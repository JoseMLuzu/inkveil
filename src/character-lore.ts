import type { CharacterId } from "./character-config";
import pilgrim from "/assets/menu/selector/locations/peregrino.jpg?url";
import erased from "/assets/menu/selector/locations/el-borrado.jpg?url";
import chronicler from "/assets/menu/selector/locations/la-cronista.jpg?url";
import cartographer from "/assets/menu/selector/locations/el-cartografo.jpg?url";

export const characterLore = {
  peregrino: {
    scene: pilgrim,
    title: "El camino sin nombre",
    biography: "Despertó al pie de un santuario con tinta goteando del sombrero y una katana que reconoció al tocarla. Desde entonces sigue un camino que aparece cada amanecer. Al anochecer, se borra detrás de él.",
  },
  el_borrado: {
    scene: erased,
    title: "La sala de los tachados",
    biography: "Alguien tachó su nombre del Archivo con tanta fuerza que rasgó la página. Él salió por la abertura, dejando su rostro al otro lado. Busca a quien lo borró. La última vez que vio esa firma, la tinta seguía fresca.",
  },
  la_cronista: {
    scene: chronicler,
    title: "La mesa del último testigo",
    biography: "Cuando la tinta llegó al Archivo, La Cronista anotó los nombres de quienes salían. A la mañana siguiente, varios nombres habían desaparecido de la lista. Volvió a escribirlos de memoria y regresó a buscar a sus dueños.",
  },
  el_cartografo: {
    scene: cartographer,
    title: "El mirador de las rutas perdidas",
    biography: "Fue el primero en notar que los caminos del Jardín cambiaban cuando nadie los miraba. Cubrió sus ojos y empezó a contar los pasos. En sus mapas todavía marca un camino de vuelta para la expedición que perdió allí.",
  },
} satisfies Record<CharacterId, { scene: string; title: string; biography: string }>;
