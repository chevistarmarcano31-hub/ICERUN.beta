/* ===== game-data.js ===== */
const ICE_RUN_DATA = (() => {
  const expRequerida = nivel => Math.round(100 * Math.pow(nivel, 1.5));
  
  return {
    expRequerida,
    roles: [
      { id:'tanque', nombre:'Tanque', habilidadPasiva:'Regeneración de escudo', habilidadActiva:'Dash explosivo' },
      { id:'asesino', nombre:'Asesino', habilidadPasiva:'Invisibilidad al quedarse quieto', habilidadActiva:'Golpe crítico garantizado' },
      { id:'soporte', nombre:'Soporte', habilidadPasiva:'Aura de curación', habilidadActiva:'Dron de rescate' },
      { id:'tactico', nombre:'Táctico', habilidadPasiva:'Visión de radar', habilidadActiva:'Torreta automática' },
      { id:'corredor', nombre:'Corredor', habilidadPasiva:'Pies ligeros', habilidadActiva:'Dash de hielo' }
    ]
  };
})();
