/** 所有纹章与控件图标均用本作几何线条绘制。 */
const glyphs:Record<string,string>={
 sword:'<path d="m4 3 5 2 10 13-2 2L4 7zM15.5 19.5l4-4m-2 3 3.5 3m-1-18-5 2-3.5 4.5M9.7 14 5 20l-1-1 4-6m-5.5 3.3 4 3.2"/>',
 cards:'<path d="m3 6 5-1-1 14-2 .4zM8.5 3.4l5.4-.6-2.3 17h-3z"/><rect x="13" y="4" width="8" height="16" rx="1" transform="rotate(9 17 12)"/><path d="m17.2 9-2 3 1.4 3 2-3z"/>',
 map:'<path d="m2.5 6 6-3 7 3 6-3v15l-6 3-7-3-6 3zM8.5 3v15m7-12v15"/>',
 quest:'<path d="M6 3h12l2 2v15H5V5zM8 8h8m-8 4h8m-8 4h5"/><path d="M9 2h6v3H9z"/>',
 gear:'<path d="m9 3 1-1h4l1 3 2 1 3-.5 2 3-2 2v3l2 2-2 3-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5-2-3 2-2v-3l-2-2 2-3 3 .5 2-1z"/><circle cx="12" cy="12" r="3.3"/>',
 field:'<path d="M3 21 7 5m-1 3 5 2 3-3 7 3-3-6-6-2-3 3-2-1"/>',
 castle:'<path d="M3 20V8h2V5h3v3h2v4h4V8h2V5h3v3h2v12h-7v-4h-4v4zM5 12h2m10 0h2"/>',
 chest:'<path d="M3 12c0-5 2-8 5-8h8c3 0 5 3 5 8v7l-2 1H5l-2-1zM3 12h18M8 5v7m8-7v7"/><rect x="10" y="11" width="4" height="5" rx=".6"/>',
 arrow:'<path d="m9 5 7 7-7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',
 drop:'<path d="m12 2 7 10-7 10-7-10z" fill="currentColor" stroke="none"/><path d="m12 5-3.7 7 3.7-2z" fill="#fff" opacity=".52" stroke="none"/>',
 timer:'<circle cx="12" cy="14" r="7.7"/><path d="M12 9v5l3 1.6M9 2.5h6M12 3v3m6 .5 2-2"/>',
 trophy:'<path d="m7 4 10 0v5c0 4-3 6-5 6s-5-2-5-6z" fill="currentColor" stroke="none"/><path d="M7 6H3v2c0 3 2 5 5 5m9-7h4v2c0 3-2 5-5 5m-4 2v4m-4 2h8m-6-2h4" />',
 coin:'<path d="m8 2 8 0 6 7v6l-6 7H8l-6-7V9z" fill="#b3782f" stroke="none"/><path d="m8 2 7.2 0 5.2 6.8v5.6l-5.2 6H8l-5.1-6V9z" fill="#f3bf60" stroke="none"/><path d="m11.5 5 5 6-5 6-4.5-6z" fill="#be8434" stroke="none"/><path d="m11.5 7-2.8 4 2.8 2z" fill="#ffe4a0" stroke="none"/>',
 book:'<path d="M3 5c3-1 6-.4 9 1.8C15 4.6 18 4 21 5v14c-3-1-6-.4-9 1.5C9 18.6 6 18 3 19zM12 7v13"/>',
 edit:'<path d="m5 16 11-11 3 3-11 11-5 1zM14 7l3 3"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="m16 7-3 7-6 3 3-7z"/>',
 branch:'<path d="M5 20v-5l7-3V4m0 9 7-3V5m-10 2 3-4 3 4m1 1 3-4 3 4"/>',
 flag:'<path d="M5 21V3m0 1c4-3 8 3 14 0l-2 5 2 4c-6 3-10-3-14 0"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zM15 8a5 5 0 0 1 0 8m2-11a9 9 0 0 1 0 14"/>'
}
export const icon=(id:string,size=20)=>`<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[id]||''}</svg>`
export const crest=`<svg viewBox="0 0 55 60" aria-hidden="true"><path d="M27.5 1 51 14v27L27.5 57 4 42V15z" fill="#202c2c" stroke="#b99759"/><path d="M27.5 5 47 17v22L27.5 52 8 40V17z" fill="none" stroke="#725f40"/><path d="m13 36 3-15 7 9L28 9l5 20 8-12 1 19-14-6z" fill="#eabb68"/><path d="m16 22 1.5 11 6-3zM28 9v21l5-1z" fill="#ac7541"/><path d="m13 38 15-5 14 5-14 10z" fill="#ba8747"/><path d="m16 38 12-3 11 3-11 2z" fill="#f3d594"/><path d="m24 42 4-2 4 2-4 4z" fill="#273333"/></svg>`
export const supplyChest=`<svg viewBox="0 0 200 130" role="img" aria-label="黄铜包边的苔纹木匣"><defs><linearGradient id="metal"><stop stop-color="#ffdf8e"/><stop offset=".45" stop-color="#dfae5f"/><stop offset="1" stop-color="#926332"/></linearGradient><linearGradient id="box" x2=".3" y2="1"><stop stop-color="#4d7669"/><stop offset="1" stop-color="#243e3b"/></linearGradient></defs>
<ellipse cx="100" cy="111" rx="68" ry="13" fill="#061817" opacity=".6"/><path d="m38 62 67-20 56 18-1 35-64 24-57-20z" fill="#253c36" stroke="#182b29" stroke-width="3"/><path d="m40 66 56 17v32L40 96z" fill="url(#box)"/><path d="m97 83 60-22v32l-60 22z" fill="#344b3d"/><path d="m39 62 7-23 17-12 62-14 23 9 12 32-63 25z" fill="#486654" stroke="#213a33" stroke-width="3"/><path d="m46 40 16-12 62-15 15 5-68 19-13 12z" fill="#75927a"/><path d="m58 49 13-12 68-19 9 6 8 23-65 22-17-15z" fill="#526e5b"/><path d="m40 62 6-22 12 9 17 5 16 15 5 12z" fill="#79917a"/><g fill="none" stroke="#2c4c43" stroke-width="2"><path d="m46 58 43 15m-47 2 50 16m-50-10 50 16m9-6 54-20m-53 27 53-19m-62-22 60-19M86 56l65-21"/></g><g fill="url(#metal)" stroke="#9b733f" stroke-width="1"><path d="m38 61 58 17 64-23 1 7-64 24-59-18z"/><path d="m38 93 58 18 65-24v8l-65 25-58-20z"/><path d="m43 67 7 2v34l-7-2zm42 13 8 2v34l-8-2zm63-13 7-3v34l-7 3z"/><path d="m46 40 9-8 8-5 11-3-13 11-7 12-4 17-8-2z"/><path d="m116 16 10-3 19 8 7 9 7 25-8 3-7-23-8-10z"/><path d="m73 49 7-12 10-11 9-3-11 13-7 17-4 21-8-2z"/></g><path d="m59 66 12 3 1 14-7 5-8-7z" fill="#efcb79" stroke="#543e29" stroke-width="2"/><path d="m64 73 3 1 1 6-4-1z" fill="#563f27"/><g fill="#e9ca86"><circle cx="47" cy="76" r="1.6"/><circle cx="89" cy="88" r="1.6"/><circle cx="151" cy="76" r="1.6"/></g><g fill="#d9c889"><path d="m25 48 2 4 4 2-4 1-2 5-1-5-4-1 4-2zm143-17 2 5 4 1-4 2-2 4-1-4-4-2 4-1z"/><circle cx="150" cy="12" r="1.4"/><circle cx="29" cy="87" r="1.2"/></g></svg>`
