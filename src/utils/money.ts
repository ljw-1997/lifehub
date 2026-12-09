const MAX_MINOR = BigInt(Number.MAX_SAFE_INTEGER)

/** Parse a decimal string without floating-point arithmetic. */
export function parseMoneyToMinor(value: string): number {
  const normalized = value.trim()
  const match = /^(0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(normalized)
  if (!match) throw new Error('请输入有效金额，最多保留两位小数；千位分隔符必须每三位使用一个逗号。')
  const wholeText = (match[1] ?? '0').replace(/,/g, '')
  if (wholeText.length > 13) throw new Error('金额超出安全范围。')

  const whole = BigInt(wholeText)
  const fraction = BigInt(((match[2] ?? '') + '00').slice(0, 2))
  const minor = whole * 100n + fraction
  if (minor <= 0n) throw new Error('金额必须大于 0。')
  if (minor > MAX_MINOR) throw new Error('金额超出安全范围。')
  return Number(minor)
}

export function formatMinorAmount(amountMinor: number | bigint, currency: string): string {
  if (typeof amountMinor === 'number' && !Number.isSafeInteger(amountMinor)) return '金额无效'
  try {
    const minor = typeof amountMinor === 'bigint' ? amountMinor : BigInt(amountMinor)
    const negative = minor < 0n
    const absolute = negative ? -minor : minor
    const whole = absolute / 100n
    const fraction = String(absolute % 100n).padStart(2, '0')
    const signedWhole: number | bigint = negative ? (whole === 0n ? -0 : -whole) : whole
    const parts = new Intl.NumberFormat('zh-CN', {
      style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).formatToParts(signedWhole)
    return parts.map((part) => part.type === 'fraction' ? fraction : part.value).join('')
  } catch {
    return `${String(amountMinor)} ${currency}（格式化失败）`
  }
}

export function formatMinorPlain(amountMinor: number): string {
  if (!Number.isSafeInteger(amountMinor)) return '0.00'
  const minor = BigInt(amountMinor)
  const negative = minor < 0n
  const absolute = negative ? -minor : minor
  const whole = absolute / 100n
  const fraction = String(absolute % 100n).padStart(2, '0')
  return `${negative ? '-' : ''}${whole.toString()}.${fraction}`
}
