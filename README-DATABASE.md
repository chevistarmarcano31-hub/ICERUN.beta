# Base de datos y sincronización

Ice Run conserva el guardado existente `iceRun_v14` en el dispositivo y mantiene una copia local en IndexedDB. Supabase añade sincronización al iniciar sesión con Google; jugar sin conexión no requiere una cuenta. Los ajustes (`audio`, `video`, HUD, layouts), progreso e inventario van dentro del guardado del jugador. La configuración compartida del panel y los códigos se almacenan aparte.

## 1. Crear el proyecto Supabase

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. En **SQL Editor**, ejecuta el contenido de `supabase/schema.sql`.
3. En **Project Settings → API**, copia el **Project URL** y la clave **anon/public** (nunca uses `service_role` en el cliente).
4. Pega esos dos valores en `html/js/database-config.js`.
5. Habilita Google en **Authentication → Providers → Google**.
6. Configura la URL callback de Google que muestra Supabase y añade a **Authentication → URL Configuration → Redirect URLs**:
   - El origen y la ruta de la versión web, por ejemplo `https://juego.example.com/**`.
   - `icerun://auth/callback` para la APK.

La aplicación web utiliza la ruta actual como callback OAuth. En Android se abre el navegador de sistema y retorna mediante `icerun://auth/callback`; `android-config/AndroidManifest.xml` contiene el intent-filter de referencia.

## 2. Autorizar administradores compartidos

1. Inicia sesión una vez con Google desde **Opciones → Cuenta y sincronización** para crear la cuenta.
2. En Supabase **Authentication → Users**, copia el UUID de esa cuenta.
3. Abre `supabase/bootstrap-admin.sql`, reemplaza el UUID de ejemplo por el copiado y ejecuta el archivo en **SQL Editor**. El script valida que la cuenta exista y se puede ejecutar otra vez sin duplicar permisos.

Para autorizar más administradores, repite el paso con el UUID de cada cuenta. Para retirar permisos:

```sql
delete from public.ice_run_admins
where user_id = 'UUID-DE-LA-CUENTA';
```

La lista de administradores solo se modifica desde el SQL Editor. El PIN local existente no autoriza cambios en la nube: las políticas RLS de Supabase exigen una cuenta incluida en `ice_run_admins`.

## 3. Datos protegidos y canjes

- Cada cuenta solo puede leer y escribir su propio `ice_run_player_saves`.
- El contenido global se puede leer tras autenticarse; solo administradores autorizados lo pueden modificar.
- Los códigos visibles se muestran en el menú. El RPC `ice_run_redeem_code` registra el canje y actualiza monedas/gemas en una sola transacción; cada código se puede reclamar una vez por cuenta.
- Los códigos retirados quedan desactivados para conservar el historial.
- La clave `anon/public` está diseñada para estar en el cliente; RLS es obligatoria. No publiques una clave `service_role`.

El progreso sigue siendo un juego cliente y puede alterarse localmente; la sincronización no constituye un sistema anti-trampas.

## 4. APK

Instala dependencias y sincroniza los plugins de Capacitor antes de compilar:

```powershell
npm install
npm run build:www
npx cap sync android
```

Fusiona el intent-filter de `android-config/AndroidManifest.xml` con el manifiesto generado de Capacitor. En la configuración OAuth de Supabase autoriza la URL de retorno `icerun://auth/callback`. Google debe usar como callback su URL `https://<project-ref>.supabase.co/auth/v1/callback`.

Tras configurar el proyecto y Google OAuth, prueba inicio/cierre de sesión, sincronización entre dos instalaciones y canjes con conexión. Prueba también modo avión: el juego y el guardado local deben seguir disponibles.
