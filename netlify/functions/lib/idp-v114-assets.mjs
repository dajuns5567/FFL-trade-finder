// Content identities of the permanent V114 replay and production assets.
export const V114_MODEL='idp-v114-directional-production';
export const V114_ASSETS=Object.freeze({
  "valuation-idp-v25-perf.js": {
    "path": "assets/idp-v114/valuation-idp-v25-perf.js",
    "blob": "a1da224eb78bf76436cda7300d7f8182782c0d86",
    "integrity": "sha384-NwZ03Y5QtTfuGp7y3MBt+M0AiKiFuNrUf4vBRq9NcG2u+/bU3/rh0mSixMMA/3St"
  },
  "sleeper-history-client-v22.js": {
    "path": "assets/idp-v114/sleeper-history-client-v22.js",
    "blob": "bf8b3975486865e72a544981350c2877024503a9",
    "integrity": "sha384-sJuZ2io96to6pQFyEfldT0RKwLd7jHHp/cT2hDATLIotEJzvFbyJ9WMQrbzvXWqN"
  },
  "modeled-player-values-v319.js": {
    "path": "assets/idp-v114/modeled-player-values-v319.js",
    "blob": "ef555382566f2a2cfff6ea8540fee82c58cb9ccb",
    "integrity": "sha384-km/DnrGoF0Cq12h2dUbLGrpYt/oxkQTCGykcQc/rcPk+sWj53yPuG0oPmpRLZbWT"
  },
  "valuation-idp-v21.js": {
    "path": "assets/idp-v114/valuation-idp-v21.js",
    "blob": "30df200d3d11f0d584a82c1d3e4acf6e20711b29",
    "integrity": "sha384-Md5m7Ykv/xjwUOAERGoCIaBZIjpLtPZ0XfNl2UcpeNY+Ufb4Arndzw9ME7Q+ugrS"
  },
  "valuation-offense-v31.js": {
    "path": "assets/idp-v114/valuation-offense-v31.js",
    "blob": "a225eb0c82aa01a4ca49a9c043c9fcbb6a831b65",
    "integrity": "sha384-UE1MEv24uzgeU96+O0nwPHkEl991eW+ZXXZn94GXoT3AZfp/vVwFGGGw96WlLXZK"
  },
  "valuation-idp-v36.js": {
    "path": "valuation-idp-v36.js",
    "blob": "7703d29ca21147cbeb5055df0e739180802d951f",
    "integrity": "sha384-oBYJFjhQgB25d7vR0nZnRYtTeQgvJhNx+nM4D4XbdPgc5Hx5rseNshfJD2jzgtnm"
  },
  "valuation-idp-v43.js": {
    "path": "valuation-idp-v43.js",
    "blob": "d244049534d31df8331587d212b3cbfc8e8b12c8",
    "integrity": "sha384-zMh3/X3ef9HBiokGD5P9dNvMLNBNXV2E/2DCkPrA8ZItSZvUaX+xocIv0v3no9pC"
  },
  "value-history-v276.js": {
    "path": "assets/idp-v114/value-history-v276.js",
    "blob": "583be3b39c0968b9e9772616f51a5e3f383479da",
    "integrity": "sha384-jwFf9KTw+AoxcWvtzRLK9LoTVT5Vn93OAZmgU5bqQM+BVmwE7jHBu4V9UHpgyD7I"
  }
});
export function directionalHtml(html){
  for(const [name,asset] of Object.entries(V114_ASSETS)){
    const tags=[...html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"([^>]*)><\/script>/g)].filter(m=>m[1]==='/'+name);
    if(tags.length!==1)throw Error('Unexpected V114 script count for '+name);
    const receipt='onload="if(event.isTrusted &amp;&amp; this.integrity)this.dataset.directionalVerified=1"';
    html=html.replace(tags[0][0],'<script src="/'+asset.path+'?v='+asset.blob+'" integrity="'+asset.integrity+'" '+receipt+tags[0][2]+'></script>');
  }
  return html;
}
