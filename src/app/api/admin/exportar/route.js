import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { addDays, isDateStr, localParts, toDate, todayStr } from "@/lib/time";
import { appointmentCharges, appointmentItems, chargesTotal } from "@/lib/booking";

export const dynamic = "force-dynamic";

const STATUS = { PENDING: "Pendiente", CONFIRMED: "Confirmada", CANCELLED: "Cancelada", NOSHOW: "No asistió", DONE: "Realizada" };

// CSV con punto y coma (lo abre bien Excel en español) y BOM para que se vean las tildes.
function csv(rows) {
  const cell = (v) => {
    const s = String(v ?? "");
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
}

// GET /api/admin/exportar?tipo=citas|ingresos&desde=YYYY-MM-DD&hasta=YYYY-MM-DD
export async function GET(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const tipo = q.get("tipo") === "ingresos" ? "ingresos" : "citas";
  const hasta = isDateStr(q.get("hasta")) ? q.get("hasta") : todayStr();
  const desde = isDateStr(q.get("desde")) ? q.get("desde") : addDays(hasta, -29);

  let body;
  if (tipo === "citas") {
    const appts = await prisma.appointment.findMany({
      where: { start: { gte: toDate(desde, 0), lt: toDate(addDays(hasta, 1), 0) } },
      orderBy: { start: "asc" },
    });
    const rows = [["Fecha", "Hora", "Clienta", "Celular", "Servicios", "Duración (min)", "Valor total", "Descuento", "Cupón", "Cobros adicionales", "Detalle adicionales", "Abono", "Estado", "Origen"]];
    for (const a of appts) {
      const p = localParts(a.start);
      rows.push([
        p.dateStr,
        `${String(Math.floor(p.min / 60)).padStart(2, "0")}:${String(p.min % 60).padStart(2, "0")}`,
        a.clientName,
        a.phone,
        appointmentItems(a).map((i) => i.name).join(" + "),
        Math.round((a.end - a.start) / 60000),
        a.price,
        a.discount,
        a.couponCode,
        chargesTotal(a),
        appointmentCharges(a).map((c) => `${c.label} (${c.amount})`).join(" | "),
        a.depositReceived ? a.depositAmount : 0,
        STATUS[a.status] || a.status,
        a.termsAcceptedAt ? "En línea" : "Panel",
      ]);
    }
    body = csv(rows);
  } else {
    const incomes = await prisma.income.findMany({ where: { date: { gte: desde, lte: hasta } }, orderBy: { date: "asc" } });
    body = csv([["Fecha", "Concepto", "Tipo", "Valor"], ...incomes.map((i) => [i.date, i.concept, i.kind, i.amount])]);
  }
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${tipo}-${desde}-a-${hasta}.csv"`,
    },
  });
}
