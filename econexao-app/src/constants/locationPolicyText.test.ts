import { readFileSync } from 'fs';
import { resolve } from 'path';
import { locationPolicyText } from './locationPolicyText';
import { CURRENT_LOCATION_POLICY_VERSION } from '../auth/locationConsent';

it('keeps the full in-app location policy synchronized with the approved document', () => {
  const source = readFileSync(resolve(__dirname, '../../../docs/privacy_location_policy.md'), 'utf8');
  expect(locationPolicyText.replace(/\r\n/g, '\n')).toBe(source.replace(/\r\n/g, '\n'));
  expect(source).toContain(`\`${CURRENT_LOCATION_POLICY_VERSION}\``);
});
