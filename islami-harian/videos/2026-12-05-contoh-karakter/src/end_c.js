window.renderAt = (t) => {
  const T = t < B[0] ? T_CORDOBA + 0.7 : t;
  charT = T; camAt(T); manAt(T); propsAt(T);
  R.render(S, cam); drawOverlay(t); return true;
};
window.ready = true;
