export type ExtensionEvent =
  | 'ext_popup_open'
  | 'ext_prompt_panel_open'
  | 'ext_template_category_select'
  | 'ext_template_search'
  | 'ext_template_action'
  | 'ext_personal_template_action'
  | 'ext_improve_start'
  | 'ext_improve_result'
  | 'ext_improve_retry'
  | 'ext_improve_copy'
  | 'ext_improve_undo'
  | 'ext_quota_exhausted'
  | 'ext_style_change'
  | 'ext_language_switch'
  | 'ext_pricing_click'

/** Only pass controlled categories. Never pass prompt, template, query, or page content. */
export function trackExtensionEvent(event: ExtensionEvent, properties: Readonly<Record<string, string>> = {}): void {
  void chrome.runtime.sendMessage({ type: 'PROMPTPRO_TRACK_EVENT', event, properties }).catch(() => {
    // Analytics must never interrupt the product action.
  })
}
