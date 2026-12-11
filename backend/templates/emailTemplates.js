const escape = value => String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);

function template(subject, link, detail) {
  return { subject, text: subject + "\n\n" + detail + "\n\n" + link,
    html: '<main style="background:#f8f4eb;color:#111;padding:24px;font:16px Arial,sans-serif;max-width:560px;margin:auto"><b>CampusMart</b><h1 style="font-size:24px">' +
      escape(subject) + '</h1><p>' + escape(detail) + '</p><p><a style="color:#2424f5" href="' + escape(link) + '">Open CampusMart</a></p></main>' };
}

module.exports = { template };
