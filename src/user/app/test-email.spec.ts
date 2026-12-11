import { isTestEmail } from './user.service';

describe('isTestEmail', () => {
  it('테스트 도메인이면 true', () => {
    expect(isTestEmail('t1@test.devdrill.net')).toBe(true);
    expect(isTestEmail(' T2@Test.DevDrill.net ')).toBe(true);
  });

  it('다른 도메인이면 false', () => {
    expect(isTestEmail('t1@devdrill.net')).toBe(false);
    expect(isTestEmail('a@test.devdrill.net.example.com')).toBe(false);
  });
});
