import { fireEvent, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "../../src/mocks/server";
import { SCENARIOS, setScenario } from "../../src/mocks/scenarios";
import { renderRoute } from "../helpers/renderRoute";

describe("Analizador: datos financieros y capacidad de pago", () => {
  it("muestra las inconsistencias financieras calculadas por el backend", async () => {
    setScenario("urbano-fraudulento");
    renderRoute(["/analizador"]);
    fireEvent.click(screen.getByRole("button", { name: /Evaluar solicitud/i }));

    expect(await screen.findByText("Ingreso atípico para la actividad")).toBeInTheDocument();
    expect(screen.getByText("Negocio con menos de 6 meses")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alerta alta de fraude" })).toBeInTheDocument();
  });

  it("distingue el amarillo por capacidad de pago del riesgo de fraude", async () => {
    const base = SCENARIOS["rural-legitimo"];
    server.use(
      http.post("*/api/v1/evaluate", () =>
        HttpResponse.json({
          ...base,
          semaforo: "amarillo",
          semaforo_fraude: "verde",
          capacidad_pago: {
            ...base.capacidad_pago,
            nivel: "insuficiente",
            carga_financiera: 0.82,
            monto_maximo_sugerido: 4_100_000,
            plazo_sugerido: 36,
            mensaje: "La cuota estimada es el 82 % del ingreso: no alcanza a cubrirla con holgura.",
          },
        }),
      ),
    );
    renderRoute(["/analizador"]);
    fireEvent.click(screen.getByRole("button", { name: /Evaluar solicitud/i }));

    expect(
      await screen.findByRole("heading", { name: /la cuota no cabe en el ingreso/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Insuficiente")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Carga financiera" })).toHaveAttribute(
      "aria-valuenow",
      "82",
    );
  });

  it("el slider de antigüedad muestra años y meses", () => {
    renderRoute(["/analizador"]);
    fireEvent.click(screen.getByRole("button", { name: /Perfil y crédito/i }));
    const slider = screen.getByRole("slider", { name: "Antigüedad del negocio" });
    expect(screen.getByText("8 años")).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: "30" } });
    expect(screen.getByText("2 años y 6 meses")).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: "4" } });
    expect(screen.getByText("4 meses")).toBeInTheDocument();
  });
});
