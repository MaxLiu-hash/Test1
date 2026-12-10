const shapes = {
  crown: '<path d="m3 6 5 4 4-7 4 7 5-4-3 12H6Z"/><path d="M7 21h10"/>',
  drop: '<path d="M12 2c-2.5 4.8-7.4 8.6-7.4 13a7.4 7.4 0 0 0 14.8 0C19.4 10.6 14.5 6.8 12 2Z"/><path d="M8 15c0 2 1.5 3.3 3 3.7"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  smile: '<path d="M4 4h16v12H9l-5 4Z"/><path d="M8 9h.5m6 0h.5m-6 3c1.6 1.6 4.4 1.6 6 0"/>',
  flag: '<path d="M5 21V4m0 1c4-4 8 4 14 0v9c-6 4-10-4-14 0"/>',
  leaf: '<path d="M4 20C0 7 10 3 21 3c1 12-7 19-15 14m0 0L16 8"/>',
  bell: '<path d="M4 17c4-3 2-6 4-10a5 5 0 0 1 8 0c2 4 0 7 4 10Z"/><path d="M10 20h4m-2-17v2"/>',
  spark: '<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6Z"/>',
  moon: '<path d="M19 16A9 9 0 0 1 8 4a9 9 0 1 0 11 12Z"/><path d="m18 3 .8 2.3L21 6l-2.2.7L18 9l-.8-2.3L15 6l2.2-.7Z"/>',
  replay: '<path d="M3.5 9a9 9 0 1 1 1 8M3 3v6h6"/><path d="m10 9 5 3-5 3Z"/>',
}
export function icon(id: keyof typeof shapes) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[id]+'</svg>'
}
export const emotes = [
  {icon:'flag',text:'双桥见！'}, {icon:'leaf',text:'春风护阵'}, {icon:'bell',text:'鸣钟助阵'},
  {icon:'spark',text:'妙策！'}, {icon:'moon',text:'月下再会'},
] as const
