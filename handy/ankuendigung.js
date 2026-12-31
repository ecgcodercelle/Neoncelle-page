// NEON CELLE — WhatsApp-Texte anzeigen (App und Admin): *fett*, _kursiv_, ~durchgestrichen~ und Links
window.waText = function (text) {
  const form = (h, z, tag) => h.replace(new RegExp(`(^|[\\s(>;„“"'])\\${z}([^\\s\\${z}](?:[^\\${z}\\n]*[^\\s\\${z}])?)\\${z}(?=$|[\\s).,!?:;<&“”"'])`, 'gm'), `$1<${tag}>$2</${tag}>`);
  return String(text == null ? '' : text).split(/((?:https?:\/\/|www\.)[^\s<>"']+)/i).map((teil, i) => {
    if (i % 2) {
      const rest = (teil.match(/[.,!?:;)*_~]+$/) || [''])[0], link = teil.slice(0, teil.length - rest.length);
      return `<a href="${esc(/^www\./i.test(link) ? 'https://' + link : link)}" target="_blank" rel="noopener">${esc(link)}</a>${esc(rest)}`;
    }
    return form(form(form(esc(teil), '*', 'b'), '_', 'i'), '~', 's');
  }).join('');
};
// Kopierte Chats: "[31.12.26, 20:15] Name: " und unsichtbare Zeichen entfernen
window.waPutzen = text => String(text).replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\r/g, '')
  .replace(/^\[(?=[^\]\n]*\d:\d\d)(?=[^\]\n]*\d[./]\d)[\d.:\/, ]{8,24}(?: ?[AP]M)?\] [^:\n]{1,60}: ?/gm, '').trim();
