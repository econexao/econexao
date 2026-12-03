"""Staging migration gate and advisors verification script for ECO-2002.

Executes safe migration list/drift verification and Supabase Advisors inspection
against the authorized staging project exclusively. Fails closed if secrets are missing,
never prints credentials, and applies migrations only when explicitly authorized.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

from dotenv import dotenv_values

BACKEND_DIR = Path(__file__).resolve().parents[1]
MIGRATIONS_DIR = BACKEND_DIR.parent / "supabase" / "migrations"
MIGRATION_FILENAME = re.compile(r"([0-9]{14})_[a-z0-9_]+\.sql")
MIGRATION_VERSION = re.compile(r"[0-9]{14}")
PROJECT_REF_PATTERN = re.compile(r"^[a-z0-9]{20}$")
_URL_PASSWORD_REGEX = re.compile(r"://([^:@\s]+):([^@\s]+)@")
_TOKEN_REGEX = re.compile(
    r"(sb_secret_[a-zA-Z0-9_-]+|eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+)"
)


def sanitize_log(text: str, secrets: list[str] | None = None) -> str:
    """Redact passwords, DSNs, tokens and explicit secret values from command output."""
    if not text:
        return ""
    redacted = _URL_PASSWORD_REGEX.sub(r"://\1:[REDACTED]@", text)
    redacted = _TOKEN_REGEX.sub("[REDACTED_TOKEN]", redacted)
    if secrets:
        for secret in secrets:
            if secret and len(secret) >= 4:
                redacted = redacted.replace(secret, "[REDACTED_SECRET]")
    return redacted


def extract_project_ref_from_url(url: str | None) -> str:
    """Extract 20-char project ref from a Supabase project URL."""
    if not url:
        return ""
    parsed = urlparse(url.strip())
    if not parsed.hostname:
        return ""
    parts = parsed.hostname.split(".")
    if len(parts) == 3 and parts[1:] == ["supabase", "co"]:
        return parts[0]
    return ""


def validate_staging_project_ref(
    project_ref: str,
    expected_staging_ref: str | None = None,
    dev_ref: str | None = None,
    test_ref: str | None = None,
    prod_ref: str | None = None,
) -> str:
    """Validate project ref is well-formed, matches expected ref, and is isolated."""
    ref = (project_ref or "").strip().lower()
    if not ref:
        raise ValueError("SUPABASE_PROJECT_REF is empty.")

    if any(marker in ref for marker in ("replace", "your", "project", "prod")):
        raise ValueError("SUPABASE_PROJECT_REF contains placeholder or production marker.")

    if not PROJECT_REF_PATTERN.fullmatch(ref):
        raise ValueError(
            "SUPABASE_PROJECT_REF must be exactly 20 lowercase alphanumeric characters."
        )

    exp = (expected_staging_ref or "").strip().lower()
    if not exp:
        raise ValueError("EXPECTED_STAGING_PROJECT_REF is missing; staging identity is required.")
    if not PROJECT_REF_PATTERN.fullmatch(exp):
        raise ValueError(
            "EXPECTED_STAGING_PROJECT_REF must be exactly 20 lowercase alphanumeric characters."
        )
    if ref != exp:
        raise ValueError(
            f"SUPABASE_PROJECT_REF '{ref}' does not match EXPECTED_STAGING_PROJECT_REF '{exp}'."
        )

    if dev_ref and ref == dev_ref.strip().lower():
        raise ValueError("Staging SUPABASE_PROJECT_REF collides with development project ref.")

    if test_ref and ref == test_ref.strip().lower():
        raise ValueError("Staging SUPABASE_PROJECT_REF collides with test project ref.")

    if prod_ref and ref == prod_ref.strip().lower():
        raise ValueError("Staging SUPABASE_PROJECT_REF collides with production project ref.")

    return ref


def run_cli_command(
    args: list[str],
    env_vars: dict[str, str],
    secrets_to_redact: list[str],
    timeout_seconds: float = 120.0,
    cwd: Path | None = None,
    *,
    structured_stdout: bool = False,
) -> tuple[int, str]:
    """Execute a CLI command safely with sanitized output."""
    root_dir = BACKEND_DIR.parent
    cmd_cwd = cwd or root_dir

    # Find npx or supabase executable
    is_win = sys.platform == "win32"
    cmd_name = f"{args[0]}.cmd" if is_win and not args[0].endswith(".cmd") else args[0]
    executable = shutil.which(cmd_name) or shutil.which(args[0])
    if not executable:
        return 1, f"Executable '{args[0]}' not found in PATH."

    full_cmd = [executable] + args[1:]
    full_env = {**os.environ, **env_vars}

    try:
        proc = subprocess.run(
            full_cmd,
            cwd=cmd_cwd,
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
            env=full_env,
            check=False,
        )
        output = proc.stdout
        if not structured_stdout or proc.returncode != 0:
            output = f"{output}\n{proc.stderr}"
        sanitized = sanitize_log(output.strip(), secrets_to_redact)
        return proc.returncode, sanitized
    except Exception as exc:
        return 1, sanitize_log(f"Error executing command: {exc}", secrets_to_redact)


def _pending_migration_versions(output: str) -> list[str]:
    payload = json.loads(output)
    if not isinstance(payload, dict):
        raise ValueError("expected a JSON object")
    rows = payload.get("migrations")
    if not isinstance(rows, list) or not rows:
        raise ValueError("migration history is missing or empty")

    expected: set[str] = set()
    for migration in MIGRATIONS_DIR.glob("*.sql"):
        match = MIGRATION_FILENAME.fullmatch(migration.name)
        if match is None or match[1] in expected:
            raise ValueError("checkout contains an invalid or duplicate migration")
        expected.add(match[1])

    pending: list[str] = []
    seen: set[str] = set()
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("invalid migration row")
        local = row.get("local")
        remote = row.get("remote")
        if (
            not isinstance(local, str)
            or not isinstance(remote, str)
            or not isinstance(row.get("time"), str)
        ):
            raise ValueError("invalid migration row fields")
        if remote and not MIGRATION_VERSION.fullmatch(remote):
            raise ValueError("invalid remote migration version")
        if not local and remote:
            raise ValueError(f"staging has migration {remote} absent from the checkout")
        if not MIGRATION_VERSION.fullmatch(local) or local in seen:
            raise ValueError("invalid or duplicate local migration version")
        seen.add(local)
        if not remote:
            pending.append(local)
        elif remote != local:
            raise ValueError(f"local migration {local} does not match remote migration {remote}")
    if seen != expected:
        raise ValueError("migration history does not cover the exact checkout")
    return pending


def check_migration_drift(
    project_ref: str,
    db_password: str,
    access_token: str,
) -> tuple[bool, str, list[str]]:
    """Run `supabase migration list` to inspect remote vs local migration drift."""
    secrets = [db_password, access_token]
    env_vars = {"SUPABASE_ACCESS_TOKEN": access_token}
    args = [
        "npx",
        "--yes",
        "supabase@2.113.0",
        "migration",
        "list",
        "--linked",
        "--password",
        db_password,
        "--output-format",
        "json",
    ]

    code, output = run_cli_command(
        args,
        env_vars=env_vars,
        secrets_to_redact=secrets,
        timeout_seconds=120.0,
        structured_stdout=True,
    )
    if code != 0:
        return False, f"supabase migration list failed (exit {code}):\n{output}", []

    try:
        return True, output, _pending_migration_versions(output)
    except ValueError as exc:
        return False, f"invalid supabase migration list response: {exc}", []


def link_staging_project(
    project_ref: str,
    db_password: str,
    access_token: str,
) -> tuple[bool, str]:
    """Establish the runner-local IPv4 database link for the validated staging project."""
    secrets = [db_password, access_token]
    code, output = run_cli_command(
        [
            "npx",
            "--yes",
            "supabase@2.113.0",
            "link",
            "--project-ref",
            project_ref,
            "--password",
            db_password,
        ],
        env_vars={"SUPABASE_ACCESS_TOKEN": access_token},
        secrets_to_redact=secrets,
        timeout_seconds=120.0,
    )
    if code != 0:
        return False, f"supabase link failed (exit {code}):\n{output}"
    return True, output


def check_supabase_advisors(
    project_ref: str,
    db_password: str,
    access_token: str,
) -> tuple[bool, str]:
    """Run `supabase db advisors` to detect security and performance issues."""
    secrets = [db_password, access_token]
    env_vars = {"SUPABASE_ACCESS_TOKEN": access_token}
    args = [
        "npx",
        "--yes",
        "supabase@2.113.0",
        "db",
        "advisors",
        "--linked",
        "--type",
        "all",
        "--fail-on",
        "error",
    ]

    code, output = run_cli_command(
        args,
        env_vars=env_vars,
        secrets_to_redact=secrets,
        timeout_seconds=120.0,
    )
    if code != 0:
        return False, f"supabase db advisors reported errors (exit {code}):\n{output}"

    return True, output


def apply_staging_migrations(
    project_ref: str,
    db_password: str,
    access_token: str,
) -> tuple[bool, str]:
    """Apply pending migrations to the authorized staging database."""
    secrets = [db_password, access_token]
    env_vars = {"SUPABASE_ACCESS_TOKEN": access_token}
    args = [
        "npx",
        "--yes",
        "supabase@2.113.0",
        "db",
        "push",
        "--linked",
        "--password",
        db_password,
        "--include-all",
        "--yes",
    ]

    code, output = run_cli_command(
        args,
        env_vars=env_vars,
        secrets_to_redact=secrets,
        timeout_seconds=600.0,  # 10 min — seed migrations with hundreds of rows need more time
    )
    if code != 0:
        return False, f"supabase db push failed (exit {code}):\n{output}"

    return True, output


def run_gate(
    project_ref: str,
    db_password: str,
    access_token: str,
    expected_staging_ref: str | None = None,
    apply_migrations: bool = False,
) -> int:
    """Orchestrate staging migration gate verification."""
    print("==================================================")
    print("ECOnexão — Staging Migration & Advisors Gate (ECO-2002)")
    print("==================================================")

    # 1. Validate Secret Presence (Fail Closed)
    missing: list[str] = []
    if not access_token or not access_token.strip():
        missing.append("SUPABASE_ACCESS_TOKEN")
    if not project_ref or not project_ref.strip():
        missing.append("SUPABASE_PROJECT_REF")
    if not db_password or not db_password.strip():
        missing.append("SUPABASE_DB_PASSWORD")

    if missing:
        print(f"[GATE][ERROR] Missing mandatory staging secret(s): {', '.join(missing)}")
        print(
            "[GATE][ERROR] Failing closed. Staging secrets must be configured in "
            "GitHub Environment 'staging'."
        )
        return 1

    # 2. Validate Project Ref Isolation
    dev_env = dotenv_values(BACKEND_DIR / ".env") if (BACKEND_DIR / ".env").exists() else {}
    test_env = (
        dotenv_values(BACKEND_DIR / ".env.test") if (BACKEND_DIR / ".env.test").exists() else {}
    )
    dev_ref = os.environ.get("DEV_PROJECT_REF") or extract_project_ref_from_url(
        dev_env.get("SUPABASE_URL")
    )
    test_ref = os.environ.get("TEST_PROJECT_REF") or extract_project_ref_from_url(
        test_env.get("SUPABASE_URL")
    )
    prod_ref = os.environ.get("PROD_PROJECT_REF")
    expected_ref = expected_staging_ref or os.environ.get("EXPECTED_STAGING_PROJECT_REF")

    try:
        valid_ref = validate_staging_project_ref(
            project_ref=project_ref,
            expected_staging_ref=expected_ref,
            dev_ref=dev_ref,
            test_ref=test_ref,
            prod_ref=prod_ref,
        )
        print(f"[GATE] Staging project ref validated: {valid_ref[:6]}...{valid_ref[-4:]}")
    except ValueError as err:
        print(f"[GATE][ERROR] Project ref validation failed: {err}")
        return 1

    # 3. Establish an IPv4-capable link only after target isolation is validated.
    # GitHub-hosted runners do not support direct IPv6 connections to Supabase.
    print("[GATE] Linking the validated staging project for IPv4 database access...")
    linked, link_output = link_staging_project(
        project_ref=valid_ref,
        db_password=db_password,
        access_token=access_token,
    )
    if not linked:
        print(f"[GATE][ERROR] Staging project link failed:\n{link_output}")
        return 1

    print("[GATE] Checking migration history before any apply...")
    ok, list_output, unapplied = check_migration_drift(
        project_ref=valid_ref,
        db_password=db_password,
        access_token=access_token,
    )
    if not ok:
        print(f"[GATE][ERROR] Migration list inspection failed:\n{list_output}")
        return 1

    if unapplied:
        if not apply_migrations:
            print(f"[GATE][ERROR] Detected {len(unapplied)} unapplied migration(s) on staging.")
            print("[GATE][ERROR] Migration apply is not authorized for this run.")
            print("[GATE][ERROR] Re-run with explicit authorization to promote migrations.")
            return 1

        print("[GATE] Applying pending migrations to staging (authorized)...")
        apply_ok, apply_output = apply_staging_migrations(
            project_ref=valid_ref,
            db_password=db_password,
            access_token=access_token,
        )
        if not apply_ok:
            print(f"[GATE][ERROR] Staging migration apply failed:\n{apply_output}")
            return 1
        ok, list_output, unapplied = check_migration_drift(
            project_ref=valid_ref,
            db_password=db_password,
            access_token=access_token,
        )
        if not ok:
            print(f"[GATE][ERROR] Post-apply migration list inspection failed:\n{list_output}")
            return 1
        if unapplied:
            print(f"[GATE][ERROR] {len(unapplied)} migration(s) remain unapplied after db push.")
            return 1

    print("[GATE] Staging migration history matches the checkout (zero unapplied migrations).")

    # 4. Supabase Advisors Inspection
    print("[GATE] Running Supabase Database Security and Performance Advisors...")
    adv_ok, adv_output = check_supabase_advisors(
        project_ref=valid_ref,
        db_password=db_password,
        access_token=access_token,
    )
    if not adv_ok:
        print(
            f"[GATE][ERROR] Supabase Advisors reported security/performance violations:\n"
            f"{adv_output}"
        )
        return 1

    print("[GATE] Supabase Advisors check PASSED (zero blocking security/performance issues).")
    print("[GATE] All staging migration gate checks PASSED successfully.")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(description="Staging Migration Gate for ECO-2002.")
    parser.add_argument(
        "--project-ref",
        default=os.environ.get("SUPABASE_PROJECT_REF", ""),
        help="Supabase staging project ref (20 lowercase alphanumeric characters)",
    )
    parser.add_argument(
        "--expected-staging-ref",
        default=os.environ.get("EXPECTED_STAGING_PROJECT_REF", ""),
        help="Expected Supabase staging project ref to verify target identity",
    )
    parser.add_argument(
        "--db-password",
        default=os.environ.get("SUPABASE_DB_PASSWORD", ""),
        help="Supabase staging database password",
    )
    parser.add_argument(
        "--access-token",
        default=os.environ.get("SUPABASE_ACCESS_TOKEN", ""),
        help="Supabase management access token",
    )
    parser.add_argument(
        "--apply-migrations",
        action="store_true",
        default=os.environ.get("APPLY_STAGING_MIGRATIONS", "").lower() in ("true", "1", "yes"),
        help="Explicitly authorize applying pending migrations to staging",
    )

    args = parser.parse_args()
    exit_code = run_gate(
        project_ref=args.project_ref,
        expected_staging_ref=args.expected_staging_ref,
        db_password=args.db_password,
        access_token=args.access_token,
        apply_migrations=args.apply_migrations,
    )
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
