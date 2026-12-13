/*
 * Sofia Kakkava funnel: site settings.
 * This is the only file that needs editing to connect the funnel to Sofia's accounts.
 */
window.SK_CONFIG = Object.assign({
  // Where every form is sent, as a JSON POST (works with Formspree, Make, Zapier, n8n,
  // and most CRM / email-platform webhooks). Each submission includes `form_type`,
  // the page, and any UTM tags the visitor arrived with.
  // LEAVE EMPTY = forms still move visitors forward, but submissions are NOT stored
  // (a warning is printed in the browser console). Set this before going live.
  formEndpoint: '',

  // Booking calendar shown after the strategy-call and certification applications.
  // TODO: replace with Sofia's own Calendly event link.
  calendlyUrl: 'https://calendly.com/preciousadekunle784',

  // Used for the speaking-enquiry fallback when no formEndpoint is set.
  contactEmail: 'hello@sofiakakkava.com',

  // Analytics. Each loads only after the visitor accepts the consent banner,
  // and the banner only appears once at least one ID is filled in.
  metaPixelId: '',  // e.g. '123456789012345'
  ga4Id: ''         // e.g. 'G-XXXXXXXXXX'
}, window.SK_CONFIG || {});
