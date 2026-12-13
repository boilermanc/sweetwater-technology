// Avoid matching plain digits, #, *, trademarks or text arrows. Include
// keycaps, flags, skin tones and both standalone and joined pictographs.
const emoji = /\p{Emoji_Presentation}|\p{Emoji_Modifier}|\p{Emoji}\uFE0F|[#*0-9]\uFE0F?\u20E3|(?![\u00A9\u00AE\u2122\u2139\u2194-\u2199\u21A9\u21AA])\p{Extended_Pictographic}/u

export function containsEmoji(value: string) {
  return emoji.test(value)
}

export const emojiMessage = 'Remove emoji to continue. Letters, numbers and business symbols are welcome.'

export function draftError(value: string, limit: number) {
  if (containsEmoji(value)) return emojiMessage
  const extra = value.length - limit
  if (extra <= 0) return ''
  return 'Remove ' + extra.toLocaleString() + (extra === 1 ? ' character' : ' characters') +
    ' to fit the ' + limit.toLocaleString() + '-character limit.'
}
