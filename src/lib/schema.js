export const themes = [
  'no_next_need_prompt',
  'reactive_not_planned',
  'adjacent_service_unawareness',
  'local_provider_default',
  'trust_in_new_professional',
  'price_or_value_doubt',
  'booking_friction',
  'support_or_refund_issue',
  'service_quality',
  'positive_no_rebook_reason',
  'other',
]

export const categories = ['ac', 'deep_clean', 'plumbing', 'salon', 'pest', 'electrician', 'appliance', 'other', 'unknown']
export const rebookSignals = ['rebooked', 'did_not_rebook', 'used_alternative', 'unclear']
export const householdTypes = ['solo', 'couple', 'family_kids', 'flatmates', 'seniors', 'unknown']
export const discoveryChannels = ['friend', 'search', 'social', 'ad', 'app_store', 'unknown']
export const alternatives = ['neighbour', 'local_mistri', 'whatsapp_group', 'other_platform', 'diy', 'none', null]
export const sources = ['play', 'apple', 'reddit', 'youtube', 'forum', 'transcript']

const allowedSource = new Set(sources)

export function validateClassifiedItem(item, sourceText) {
  if (!item || typeof item !== 'object') throw new Error('Classification must be an object')
  if (typeof item.id !== 'string' || !item.id) throw new Error('Classification id is required')
  if (!allowedSource.has(item.source)) throw new Error('Classification source is invalid')
  if (item.rating !== null && (!Number.isInteger(item.rating) || item.rating < 1 || item.rating > 5)) {
    throw new Error('Classification rating is invalid')
  }
  if (typeof item.is_repeat_relevant !== 'boolean') throw new Error('is_repeat_relevant is required')
  if (!themes.includes(item.theme)) throw new Error('Classification theme is invalid')
  if (!categories.includes(item.service_category)) throw new Error('Classification category is invalid')
  if (item.city !== null && typeof item.city !== 'string') throw new Error('Classification city is invalid')
  if (!householdTypes.includes(item.household_type)) throw new Error('Classification household_type is invalid')
  if (!discoveryChannels.includes(item.discovery_channel)) throw new Error('Classification discovery_channel is invalid')
  if (item.post_service_expectation !== null && typeof item.post_service_expectation !== 'string') {
    throw new Error('Classification post_service_expectation is invalid')
  }
  if (!rebookSignals.includes(item.rebook_signal)) throw new Error('Classification rebook_signal is invalid')
  if (!alternatives.includes(item.alternative_used)) throw new Error('Classification alternative_used is invalid')
  if (item.reason_quote !== null) {
    if (typeof item.reason_quote !== 'string' || typeof sourceText !== 'string' || !sourceText.includes(item.reason_quote)) {
      item.reason_quote = null
      item.confidence = typeof item.confidence === 'number'
        ? Math.round(Math.max(0, item.confidence - 0.2) * 1000) / 1000
        : 0
    } else if (item.reason_quote.trim().split(/\s+/).length > 25) {
      item.reason_quote = null
      item.confidence = typeof item.confidence === 'number'
        ? Math.round(Math.max(0, item.confidence - 0.2) * 1000) / 1000
        : 0
    }
  }
  if (typeof item.confidence !== 'number' || item.confidence < 0 || item.confidence > 1) {
    throw new Error('Classification confidence is invalid')
  }
  return item
}

export function classificationResponseSchema() {
  return {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            source: { type: 'string', enum: sources },
            rating: { type: ['number', 'null'] },
            is_repeat_relevant: { type: 'boolean' },
            theme: { type: 'string', enum: themes },
            service_category: { type: 'string', enum: categories },
            city: { type: ['string', 'null'] },
            household_type: { type: 'string', enum: householdTypes },
            discovery_channel: { type: 'string', enum: discoveryChannels },
            post_service_expectation: { type: ['string', 'null'] },
            rebook_signal: { type: 'string', enum: rebookSignals },
            alternative_used: { type: ['string', 'null'], enum: alternatives },
            reason_quote: { type: ['string', 'null'] },
            confidence: { type: 'number', minimum: 0, maximum: 1 },
          },
          required: ['id', 'source', 'rating', 'is_repeat_relevant', 'theme', 'service_category', 'city', 'household_type', 'discovery_channel', 'post_service_expectation', 'rebook_signal', 'alternative_used', 'reason_quote', 'confidence'],
        },
      },
    },
    required: ['items'],
  }
}
