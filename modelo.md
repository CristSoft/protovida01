🧬 Especie: Bión Simplex

Un organismo súper básico, donde cada parte hace UNA sola cosa concreta, y depende directamente de la anterior.

⚙️ Sistema (10 partes simples y encadenadas)
Boca (entrada de azúcar)
Absorbe glucosa disuelta en agua del entorno.
👉 Sin glucosa, no hay energía.
Bolsa digestiva
Rompe la glucosa en partes más pequeñas usando una enzima fija.
👉 Solo sirve para eso.
Cámara de energía
Convierte esa glucosa en energía (ATP).
👉 Sin glucosa procesada, no produce nada.
Tubos de distribución
Llevan ATP a todo el cuerpo.
👉 Sin energía, no transportan nada.
Músculo contráctil
Usa ATP para contraerse y mover el organismo.
👉 Sin movimiento, no llega a la comida.
Sensor químico
Detecta dónde hay más glucosa en el agua.
👉 Sin esto, se mueve al azar.
Centro de decisión
Recibe señal del sensor y activa el músculo hacia la comida.
👉 Sin señal, no hay dirección.
Pared corporal
Mantiene el agua dentro y evita que se rompa.
👉 Sin estructura, todo se desarma.
Bolsa de reserva
Guarda un poco de glucosa para emergencias.
👉 Permite sobrevivir cuando no hay comida inmediata.
Sistema reproductivo por división ⭐
Cuando la bolsa de reserva se llena:
duplica todas las partes
se divide en dos organismos iguales
👉 Necesita energía, estructura y control funcionando.
🔁 Dependencia total (bien directa)
Sin glucosa → no hay ATP
Sin ATP → no hay movimiento
Sin movimiento → no hay glucosa
Sin estructura → no hay organismo
Sin reserva → no hay reproducción

👉 Es un circuito cerrado mínimo.

🧠 Lo importante (bien al hueso)

Cada parte hace algo simple y concreto:

“Absorber glucosa”
“Romper glucosa”
“Moverse”
“Detectar glucosa”

Nada está escondido en frases vagas.



🧠 Supuestos del modelo (bien concretos)
El “mundo” es agua con concentración de glucosa variable
El organismo NO sabe dónde está la glucosa globalmente
Solo puede:
medir glucosa en su posición actual
comparar con la medición anterior
Movimiento:
inicialmente aleatorio
luego dirigido por gradiente (si detecta mejora)
⚙️ Variables internas
energia (ATP)
glucosa_actual
glucosa_anterior
direccion_actual   // vector (dx, dy)
reserva_glucosa
🔁 Loop principal de vida
MIENTRAS energia > 0:

    glucosa_actual = medir_glucosa_entorno()

    SI glucosa_actual > 0:
        ingerir(glucosa_actual)
        procesar_glucosa()

    decidir_movimiento()

    moverse(direccion_actual)

    gastar_energia_base()

    SI reserva_glucosa > UMBRAL_REPRODUCCION:
        reproducirse()
🔬 Funciones simples (sin caja negra)
Medir glucosa
func medir_glucosa_entorno():
    return concentracion_local  // valor del entorno inmediato
Ingerir glucosa
func ingerir(cantidad):
    reserva_glucosa += cantidad
Procesar glucosa → energía
func procesar_glucosa():
    SI reserva_glucosa > 0:
        convertir = min(reserva_glucosa, CAPACIDAD_PROCESO)
        energia += convertir * FACTOR_ENERGIA
        reserva_glucosa -= convertir
Decidir movimiento (la clave que preguntabas)
func decidir_movimiento():

    SI glucosa_actual > glucosa_anterior:
        // va bien → sigue en la misma dirección
        direccion_actual = direccion_actual

    SINO:
        // va mal → cambia dirección al azar
        direccion_actual = direccion_aleatoria()

    glucosa_anterior = glucosa_actual
Movimiento
func moverse(dir):
    posicion = posicion + dir
    energia -= COSTO_MOVIMIENTO
Reproducción (división)
func reproducirse():

    SI energia > COSTO_DIVISION:

        hijo = copiar_estado_basico()

        energia = energia / 2
        hijo.energia = energia

        reserva_glucosa = reserva_glucosa / 2
        hijo.reserva_glucosa = reserva_glucosa

        ubicar_hijo_cerca()


Resumen sobre el comportamiento:
Empieza moviéndose al azar
Encuentra un poco de glucosa
Compara:
si ahora hay más que antes → sigue en esa dirección
si hay menos → cambia al azar
Eso genera un comportamiento tipo:
👉 “voy probando… ah, acá mejora… sigo por acá”
🧠 Traducción conceptual

Es básicamente un algoritmo ultra simple:

“Si mejora, sigo. Si empeora, pruebo otra cosa.”

Sin mapa, sin inteligencia real…
pero igual termina encontrando la comida.