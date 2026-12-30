// Line pictograms, one per app, all drawn from the same kit (same stroke, same corner radius, same layout:
// what you hold at the bottom left, what it turns into at the top right). Styled by the global `.pg` rules
// in Base.astro: the container sets `color` (lines), `--c` (the one highlighted part) and `--tilebg`
// (fill of the parts, normally the container background).
export interface PictogramDef { viewBox: string; body: string }

export const PICTOGRAMS: Record<string, PictogramDef> = {
  "gamepad-pro": {
    viewBox: "0 0 320 240",
    body: `<rect class="ln fb" x="164" y="36" width="128" height="78" rx="14"/>
<circle class="ln dim" cx="198" cy="84" r="11"/>
<circle class="ln dim" cx="252" cy="76" r="17"/>
<circle class="fa" cx="252" cy="76" r="8"/>
<path class="da" d="M158 155C204 146 244 130 251 96"/>
<path class="ln fb" d="M62 128h84a34 34 0 0 1 34 34v8a30 30 0 0 1-30 30c-12 0-18-12-28-12h-36c-10 0-16 12-28 12a30 30 0 0 1-30-30v-8a34 34 0 0 1 34-34z"/>
<path class="ln thick" d="M70 149v22M59 160h22"/>
<circle class="ln" cx="138" cy="147" r="6"/><circle class="ln" cx="138" cy="173" r="6"/><circle class="ln" cx="125" cy="160" r="6"/>
<circle class="fa" cx="151" cy="160" r="6.5"/>`,
  },
  "wasdo": {
    viewBox: "0 0 320 240",
    body: `<rect class="ln fb" x="164" y="36" width="128" height="78" rx="14"/>
<circle class="ln dim" cx="198" cy="80" r="15"/>
<circle class="fa" cx="198" cy="73" r="6.5"/>
<circle class="ln" cx="258" cy="70" r="10"/>
<path class="ln" d="M258 52v8M258 80v8M240 70h8M268 70h8"/>
<path class="da" d="M78 120C96 96 150 92 176 84"/>
<path class="da" d="M174 134C192 118 236 112 252 86"/>
<rect class="fa" x="58" y="126" width="32" height="32" rx="8"/>
<rect class="ln fb" x="22" y="164" width="32" height="32" rx="8"/>
<rect class="ln fb" x="58" y="164" width="32" height="32" rx="8"/>
<rect class="ln fb" x="94" y="164" width="32" height="32" rx="8"/>
<text class="tx on" x="74" y="147">W</text><text class="tx" x="38" y="185">A</text><text class="tx" x="74" y="185">S</text><text class="tx" x="110" y="185">D</text>
<rect class="ln fb" x="150" y="138" width="40" height="58" rx="20"/>
<path class="ln" d="M150 162h40M170 138v24"/>`,
  },
  "joylink": {
    viewBox: "0 0 320 240",
    body: `<rect class="ln fb" x="198" y="32" width="96" height="64" rx="9"/>
<path class="ln" d="M246 96v14M228 110h36"/>
<circle class="fa" cx="246" cy="64" r="8"/>
<path class="ln" d="M172.4 114.2A14 14 0 0 1 183.8 125.6"/>
<path class="ln" style="opacity:.7" d="M174.2 104.4A24 24 0 0 1 193.6 123.8"/>
<path class="ln dim" d="M175.9 94.5A34 34 0 0 1 203.5 122.1"/>
<rect class="ln fb" x="26" y="124" width="148" height="80" rx="16"/>
<path class="ln thick" d="M62 153v22M51 164h22"/>
<circle class="ln" cx="138" cy="151" r="6"/><circle class="ln" cx="138" cy="177" r="6"/><circle class="ln" cx="125" cy="164" r="6"/>
<circle class="fa" cx="151" cy="164" r="6.5"/>`,
  },
  "relaypad": {
    viewBox: "0 0 320 240",
    body: `<rect class="ln fb" x="34" y="40" width="48" height="126" rx="11"/>
<path class="ln dim" d="M58 56v64"/>
<circle class="fa" cx="58" cy="146" r="5"/>
<path class="da" d="M90 74C150 56 204 66 212 96"/>
<rect class="ln fb" x="130" y="106" width="162" height="94" rx="16"/>
<circle class="ln dim" cx="156" cy="153" r="9"/><circle class="ln dim" cx="266" cy="153" r="9"/>
<path class="fa" d="M203 139l23 14-23 14z"/>`,
  },
  "gamepad-tester": {
    viewBox: "0 0 320 240",
    body: `<circle class="ln fb" cx="110" cy="120" r="68"/>
<circle class="ln dim" cx="110" cy="120" r="34" style="stroke-dasharray:.1 7.5"/>
<path class="ln dim" d="M110 52v136M42 120h136"/>
<path class="ln" d="M110 120l25-20"/>
<circle class="so" cx="110" cy="120" r="3.5"/>
<circle class="fa" cx="137" cy="98" r="9"/>
<path class="ln" d="M208 188h88"/>
<rect class="ln fb" x="216" y="122" width="16" height="66" rx="5"/>
<rect class="fa" x="244" y="92" width="16" height="96" rx="5"/>
<rect class="ln fb" x="272" y="142" width="16" height="46" rx="5"/>`,
  },
  "whendo": {
    viewBox: "0 0 320 240",
    body: `<path class="ln" d="M66 84v24a12 12 0 0 0 12 12h42"/><path class="ln" d="M112 113l9 7-9 7"/>
<path class="ln" d="M160 144v24a12 12 0 0 0 12 12h42"/><path class="ln" d="M206 173l9 7-9 7"/>
<rect class="ln fb" x="28" y="36" width="76" height="48" rx="14"/>
<circle class="ln" cx="66" cy="60" r="11"/><path class="ln" d="M66 53v7l5 3"/>
<rect class="ln fb" x="122" y="96" width="76" height="48" rx="14"/>
<path class="ln" d="M160 107l13 13-13 13-13-13z"/>
<rect class="fa" x="216" y="156" width="76" height="48" rx="14"/>
<path d="M257 166l-11 16h8l-3 12 11-16h-8z" fill="#14130f"/>`,
  },
  "apk-extractor": {
    viewBox: "0 0 320 240",
    body: `<rect class="ln dim" x="26" y="70" width="72" height="72" rx="18"/>
<rect class="ln fb" x="42" y="86" width="72" height="72" rx="18"/>
<rect class="ln" x="60" y="104" width="13" height="13" rx="3.5"/><rect class="ln" x="83" y="104" width="13" height="13" rx="3.5"/>
<rect class="ln" x="60" y="127" width="13" height="13" rx="3.5"/><rect class="ln" x="83" y="127" width="13" height="13" rx="3.5"/>
<path class="da" d="M128 122h46"/><path class="ln" d="M172 113l11 9-11 9"/>
<path class="fa" d="M214 66h36l26 26v74a12 12 0 0 1-12 12h-50a12 12 0 0 1-12-12V78a12 12 0 0 1 12-12z"/>
<path class="ln" d="M250 66v16a10 10 0 0 0 10 10h16"/>
<text class="tx on" x="239" y="150" style="font-size:16px">.apk</text>`,
  },
  "slopswipe": {
    viewBox: "0 0 320 240",
    body: `<rect class="ln fb" x="44" y="88" width="66" height="108" rx="13"/>
<path class="ln" d="M70 132l18 10-18 10z"/>
<rect class="ln fb" x="210" y="88" width="66" height="108" rx="13"/>
<path class="ln" d="M236 132l18 10-18 10z"/>
<rect class="da dim" x="127" y="88" width="66" height="108" rx="13" style="opacity:.55"/>
<path class="ln dim" d="M148 176v14M160 168v22M172 176v14"/>
<g transform="rotate(-9 160 96)">
<rect class="fa" x="127" y="36" width="66" height="108" rx="13"/>
<path d="M160 70c2.2 10 6 13.800 16 16-10 2.200-13.800 6-16 16-2.200-10-6-13.800-16-16 10-2.200 13.800-6 16-16z" fill="#14130f"/>
</g>`,
  },
  "hero": {
    viewBox: "0 0 600 520",
    body: `<path class="da" d="M122 366C152 340 200 334 236 328"/>
<path class="da" d="M210 242h26"/>
<path class="da" d="M148 104C192 108 232 118 252 134"/>
<path class="da" d="M300 90v36"/>
<path class="da" d="M470 126C440 150 402 160 364 168"/>
<path class="da" d="M460 258h-96"/>
<path class="da" d="M446 408C422 380 392 356 364 344"/>
<path class="da" d="M286 404C290 392 294 384 296 374"/>
<rect class="ln fb" x="240" y="130" width="120" height="240" rx="24"/>
<path class="ln dim" d="M286 146h28"/>
<g style="--c:#F2C14E">
<circle class="fa" cx="286" cy="232" r="15"/><circle class="fa" cx="322" cy="224" r="10"/>
<circle class="fa" cx="316" cy="266" r="17"/><circle class="fa" cx="282" cy="274" r="8"/>
</g>
<g style="--c:#FF7718" transform="translate(60 -10)">
<rect class="ln fb" x="34" y="40" width="48" height="126" rx="11"/>
<path class="ln dim" d="M58 56v64"/><circle class="fa" cx="58" cy="146" r="5"/>
</g>
<g style="--c:#FF6F61">
<rect class="ln fb" x="196" y="46" width="64" height="42" rx="13"/>
<circle class="ln" cx="228" cy="67" r="10"/><path class="ln" d="M228 61v6l4 3"/>
<path class="ln" d="M264 67h22"/><path class="ln" d="M280 61l7 6-7 6"/>
<rect class="fa" x="292" y="46" width="64" height="42" rx="13"/>
<path d="M327 55l-10 14h7l-3 11 10-14h-7z" fill="#14130f"/>
</g>
<g style="--c:#D9FF3D" transform="translate(232 12)">
<rect class="ln fb" x="198" y="32" width="96" height="64" rx="9"/>
<path class="ln" d="M246 96v14M228 110h36"/><circle class="fa" cx="246" cy="64" r="8"/>
</g>
<g style="--c:#FF6B2C" transform="translate(14 76)">
<rect class="fa" x="58" y="126" width="32" height="32" rx="8"/>
<rect class="ln fb" x="22" y="164" width="32" height="32" rx="8"/>
<rect class="ln fb" x="58" y="164" width="32" height="32" rx="8"/>
<rect class="ln fb" x="94" y="164" width="32" height="32" rx="8"/>
<text class="tx on" x="74" y="147">W</text><text class="tx" x="38" y="185">A</text><text class="tx" x="74" y="185">S</text><text class="tx" x="110" y="185">D</text>
<rect class="ln fb" x="150" y="138" width="40" height="58" rx="20"/>
<path class="ln" d="M150 162h40M170 138v24"/>
</g>
<g style="--c:#1CCB95">
<circle class="ln fb" cx="512" cy="258" r="50"/>
<path class="ln dim" d="M512 208v100M462 258h100"/>
<path class="ln" d="M512 258l19-15"/><circle class="so" cx="512" cy="258" r="3.5"/>
<circle class="fa" cx="533" cy="241" r="8"/>
</g>
<g style="--c:#E11D48" transform="translate(4 242)">
<path class="ln fb" d="M62 128h84a34 34 0 0 1 34 34v8a30 30 0 0 1-30 30c-12 0-18-12-28-12h-36c-10 0-16 12-28 12a30 30 0 0 1-30-30v-8a34 34 0 0 1 34-34z"/>
<path class="ln thick" d="M70 149v22M59 160h22"/>
<circle class="ln" cx="138" cy="147" r="6"/><circle class="ln" cx="138" cy="173" r="6"/><circle class="ln" cx="125" cy="160" r="6"/>
<circle class="fa" cx="151" cy="160" r="6.5"/>
</g>
<g style="--c:#2E9E68">
<rect class="ln fb" x="296" y="414" width="52" height="84" rx="11"/>
<path class="ln" d="M316 448l15 9-15 9z"/>
<g transform="rotate(-9 262 440)">
<rect class="fa" x="236" y="398" width="52" height="84" rx="11"/>
<path d="M262 425c1.800 8 4.800 11 13 13-8.200 2-11.200 5-13 13-1.800-8-4.800-11-13-13 8.200-2 11.200-5 13-13z" fill="#14130f"/>
</g>
</g>
<g style="--c:#32DC82" transform="translate(238 316)">
<path class="fa" d="M214 66h36l26 26v74a12 12 0 0 1-12 12h-50a12 12 0 0 1-12-12V78a12 12 0 0 1 12-12z"/>
<path class="ln" d="M250 66v16a10 10 0 0 0 10 10h16"/>
<text class="tx on" x="239" y="150" style="font-size:16px">.apk</text>
</g>`,
  },
  "gamepad-pro-tall": {
    viewBox: "0 0 320 310",
    body: `<rect class="ln fb" x="164" y="30" width="128" height="82" rx="14"/>
<circle class="ln dim" cx="198" cy="80" r="14"/>
<circle class="so" cx="198" cy="80" r="4"/>
<circle class="ln dim" cx="252" cy="70" r="17"/>
<circle class="fa" cx="252" cy="70" r="8"/>
<path class="da" d="M160 232C218 214 250 160 252 92"/>
<path class="da" d="M72 212C76 150 150 116 186 92"/>
<path class="ln fb" d="M62 204h84a34 34 0 0 1 34 34v8a30 30 0 0 1-30 30c-12 0-18-12-28-12h-36c-10 0-16 12-28 12a30 30 0 0 1-30-30v-8a34 34 0 0 1 34-34z"/>
<path class="ln thick" d="M70 225v22M59 236h22"/>
<circle class="ln" cx="138" cy="223" r="6"/><circle class="ln" cx="138" cy="249" r="6"/><circle class="ln" cx="125" cy="236" r="6"/>
<circle class="fa" cx="151" cy="236" r="6.5"/>`,
  },
};
