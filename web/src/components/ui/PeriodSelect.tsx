import { usePeriodo } from "../../lib/store";
import { Segmented } from "./Controls";

/** Período global (7/30/90 dias) usado pelos indicadores. */
export function PeriodSelect() {
  const [dias, setDias] = usePeriodo();
  return (
    <Segmented id="periodo" valor={dias} onChange={setDias}
      opcoes={[{ valor: 7, rotulo: "7 dias" }, { valor: 30, rotulo: "30 dias" }, { valor: 90, rotulo: "90 dias" }]} />
  );
}
