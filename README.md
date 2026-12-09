# ICE RUN - Juego de Acción

## Estado del Proyecto

El proyecto ha sido restaurado a su estructura original con archivos JS y CSS separados después de problemas de codificación con la versión consolidada.

### Problemas Resueltos

1. **Problemas de codificación**: Los caracteres especiales (emojis, acentos) aparecían como "â„ï¸" en lugar de "❄️"
2. **Botones no funcionales**: Se restauró la interfaz completa y el orden correcto de carga de los módulos del juego.
3. **Archivos separados**: Se restauró la estructura original con archivos individuales

### Soluciones Implementadas

#### 1. Corrección de Codificación
- **encoding-fix.js**: Script que corrige problemas de codificación en tiempo de ejecución
- Corrige emojis mal codificados (❄️, 💨, 🗡️, etc.)
- Corrige caracteres españoles (á, é, í, ó, ú, ñ)

#### 2. Reparación de Botones
- **ui.js**: Conecta los controles de navegación, opciones, personalización y juego.
- **index.html**: Carga cada módulo una sola vez y en el orden requerido.

#### 3. Estructura Restaurada
```
ICE RUN/
├── html/
│   ├── admin.html              # Acceso independiente al panel
│   ├── index.html              # Archivo principal (corregido)
│   ├── css/                    # Estilos separados
│   │   ├── base.css
│   │   ├── admin.css
│   │   ├── components.css
│   │   ├── hud.css
│   │   ├── screens.css
│   │   ├── levelup.css
│   │   └── mobile-hud-editor.css
│   └── js/                     # Scripts separados
│       ├── config.js
│       ├── characters.js
│       ├── save.js
│       ├── game-data.js
│       ├── utils.js
│       ├── customization.js
│       ├── audio-input.js
│       ├── entities.js
│       ├── weapons.js
│       ├── game.js
│       ├── ui.js
│       ├── admin.js            # Editor con persistencia local
│       └── encoding-fix.js     # Corrección de codificación
└── README.md                  # Este archivo
```

### Cómo Probar el Juego

Abre `html/index.html` y prueba la navegación del menú, las opciones, los logros y el inicio de una run. En el lobby puedes abrir las listas de personajes y comprar desbloqueos; en la tienda permanente, revisa las categorías de personajes y consumibles. Los consumibles comprados se guardan en el inventario meta y se incorporan a las runs.

### Notas Importantes

1. **Los botones ahora deberían funcionar**: Se restauró toda la funcionalidad
2. **La codificación está corregida**: Los caracteres especiales se muestran correctamente
3. **Estructura óptima**: Archivos separados para mejor mantenimiento
4. **Sistemas de respaldo**: Se incluyen scripts de reparación por si acaso

### Si los problemas persisten

1. Borrar caché del navegador
2. Recargar la página con Ctrl+F5
3. Verificar consola del navegador (F12) para errores
4. Ejecutar `test-game.html` para diagnóstico

### Características del Juego Restauradas

- ✅ Menú principal funcional
- ✅ Sistema de armería con rifles de francotirador
- ✅ Personalización de personajes
- ✅ Listas de personajes desbloqueados y bloqueados con compra
- ✅ Slime verde como mob hostil, fuera de la selección de personajes
- ✅ Sistema de logros
- ✅ Tienda permanente con categorías de personajes y consumibles
- ✅ Controles táctiles para móvil
- ✅ Sistema de HUD personalizable
- ✅ Modos de juego (Normal, Supervivencia)

### Administración y configuración

- Abre `html/admin.html` para entrar al panel; ya no hay accesos de Admin dentro del juego.
- La pestaña **Configuración** permite ajustar `CFG.W` y `CFG.H`, reglas y datos del juego, además de importar/exportar los cambios como JSON.
- Los cambios del panel se guardan en `localStorage` del navegador. No modifican los archivos del juego ni se sincronizan con otros dispositivos.
- Los personajes se editan desde el panel de administración; **Usuarios** indica que el juego todavía no tiene un sistema de cuentas.
- Las pistas de música se cargan desde `html/audio/audio/`.
- El PIN del panel es una barrera de interfaz, no autenticación segura para publicar contenido: el proyecto no tiene backend ni cuentas.

### Archivos Limpiados

Se eliminaron archivos de desarrollo innecesarios manteniendo solo lo esencial para el juego.

---
**Estado**: ✅ Proyecto restaurado y funcional
**Última actualización**: Restauración completa después de problemas de consolidación