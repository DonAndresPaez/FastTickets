import { Router } from "express";
import { query } from "../db";
import { requireAuth } from "../middleware/requireAuth";
import type { Ticket } from "../types/event";

export const favoritesRouter = Router();

favoritesRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query<Ticket>(
      `SELECT t.*, r.race_name, r.city
       FROM favorites f
       JOIN tickets t ON t.id = f.ticket_id
       JOIN race r ON r.id = t.race_id
       WHERE f.user_id = $1
       ORDER BY t.event_day, t.id`,
      [req.user!.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

favoritesRouter.put("/:ticketId", requireAuth, async (req, res, next) => {
  try {
    const ticketId = Number(req.params.ticketId);
    if (!Number.isInteger(ticketId) || ticketId < 1 || ticketId > 2147483647) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    const { rows } = await query("SELECT id FROM tickets WHERE id = $1", [ticketId]);
    if (rows.length === 0) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    await query(
      "INSERT INTO favorites (user_id, ticket_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [req.user!.id, ticketId]
    );
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

favoritesRouter.delete("/:ticketId", requireAuth, async (req, res, next) => {
  try {
    const ticketId = Number(req.params.ticketId);
    if (!Number.isInteger(ticketId) || ticketId < 1 || ticketId > 2147483647) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    await query("DELETE FROM favorites WHERE user_id = $1 AND ticket_id = $2", [req.user!.id, ticketId]);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
