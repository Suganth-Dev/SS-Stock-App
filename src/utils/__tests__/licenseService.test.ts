import { formatActivationCodeInput, hashActivationCode } from '../../services/licenseService';

describe('licenseService', () => {
  it('formats activation code input cleanly with hyphens', () => {
    expect(formatActivationCodeInput('ss7k92lpx4qm')).toBe('SS7K-92LP-X4QM');
    expect(formatActivationCodeInput('SS7K92LPX4QM')).toBe('SS7K-92LP-X4QM');
    expect(formatActivationCodeInput('ss7k-92lp-x4qm')).toBe('SS7K-92LP-X4QM');
    expect(formatActivationCodeInput('ss7k')).toBe('SS7K');
    expect(formatActivationCodeInput('ss7k9')).toBe('SS7K-9');
  });

  it('generates consistent SHA-256 hashes regardless of hyphens and casing', async () => {
    const hash1 = await hashActivationCode('SS7K-92LP-X4QM');
    const hash2 = await hashActivationCode('ss7k92lpx4qm');
    const hash3 = await hashActivationCode('SS7K 92LP X4QM');

    expect(hash1).toBe(hash2);
    expect(hash2).toBe(hash3);
    expect(hash1).toHaveLength(64);
  });
});
