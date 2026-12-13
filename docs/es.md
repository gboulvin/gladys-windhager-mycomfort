# Windhager myComfort

Supervise una caldera Windhager (pellets, leña, gas, gasóleo) desde Gladys: temperaturas, quemador, alarmas y horas de funcionamiento, leídos de su pasarela myComfort (RC7030) en la red local.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Windhager myComfort** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e indique la **dirección de la pasarela** (IP de la pasarela myComfort en su red), el **puerto** (80 por defecto), el **usuario** y la **contraseña** de su interfaz web, y el intervalo de actualización (mínimo un minuto). Haga clic en **Probar la conexión**: se muestra el número de calderas encontradas. Después abra la pestaña **Descubrimiento** y añada su caldera.

## Uso

Cada caldera se convierte en un dispositivo con: temperatura de la caldera, consigna, potencia (%), quemador en marcha, alarma, número de arranques del quemador y tiempo de funcionamiento. Los valores se leen en el intervalo elegido.

## Escenas y paneles

- **Disparadores**: _Quemador encendido o apagado_ y _Alarma de caldera activada o borrada_ (variables: estado del quemador, potencia, código de alarma).
- **Acción**: _Leer una caldera ahora_ devuelve la temperatura, el estado del quemador y el de la alarma.
- **Widget** _Estado de la caldera_: temperaturas de caldera y consigna, estado del quemador y de la alarma, y un botón para actualizar.

## Límites

- La integración solo habla con la pasarela de su red local (sin cuenta cloud de Windhager) y solo lee: nunca cambia un ajuste de la caldera.
- La API de la pasarela se deduce del cliente comunitario [mycomfortclient](https://github.com/sarabanjina/mycomfortclient), probado en una BioWIN II. Otros modelos pueden ofrecer menos valores: un valor no disponible simplemente no se publica.
- La aplicación Windhager puede cambiar la contraseña local de la pasarela: actualícela aquí si la prueba de conexión es rechazada.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-windhager-mycomfort/issues).
