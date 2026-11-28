import { Router } from "express";
import bcrypt from "bcryptjs";
import { clearAdminSessionCookie, setAdminSessionCookie } from "../auth/session";
import { query, withTransaction } from "../db";
import { requireAdmin } from "../middleware/requireAdmin";
import type { Race, Ticket } from "../types/event";
import { isNumberObject } from "util/types";

// admins only log in, their accounts come from npm run db:seed-admins
export const adminRouter = Router();

interface AdminRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  password_hash: string;
}

class AdminError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// input validation helpers

// true for a real calendar date in YYYY-MM-DD form
function isValidDay(day: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const date = new Date(day + "T00:00:00Z");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}
const isPositiveInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;
const isNonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

// no email code for admins, the seeded addresses aren't real inboxes
adminRouter.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};

    if (!isNonEmpty(email) || !isNonEmpty(password)) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const { rows } = await query<AdminRow>(
      `SELECT id, first_name, last_name, email, password_hash
       FROM admins
       WHERE LOWER(email) = LOWER($1)`,
      [email.trim()],
    );

    const admin = rows[0];
    const valid = admin && (await bcrypt.compare(password, admin.password_hash));

    if (!admin || !valid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    setAdminSessionCookie(res, admin.id);
    res.json({
      admin: { id: admin.id, firstName: admin.first_name, lastName: admin.last_name, email: admin.email },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/logout", (_req, res) => {
  clearAdminSessionCookie(res);
  res.status(204).end();
});

adminRouter.get("/me", requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, first_name AS "firstName", last_name AS "lastName", email
       FROM admins
       WHERE id = $1`,
      [req.admin!.id],
    );

    if (!rows[0]) {
      clearAdminSessionCookie(res);
      res.status(401).json({ error: "Admin login required" });
      return;
    }

    res.json({ admin: rows[0] });
  } catch (err) {
    next(err);
  }
});

// CREATE
// POST api/admin/races - create a new race
adminRouter.post("/races", requireAdmin, async (req, res, next) => {
  try {
    const { race_name, city, start_date, end_date } = req.body ?? {};

    if (!race_name || !city || !isValidDay(start_date) || !isValidDay(end_date)) {
      res.status(400).json({error : "Invalid body"});
      return
    }

    if(new Date(start_date) > new Date(end_date)) {
      res.status(400).json({error : "Invalid date range"});
      return
    }

    const { rows } = await query(
      `INSERT INTO race (race_name, city, start_date, end_date)
      VALUES ($1, $2, $3, $4)
      RETURNING *`,
      [race_name, city, start_date, end_date]
    )

    res.status(201).json(rows[0]);
  } catch (err) {
      next(err);
  }
});

// POST api/admin/races/:id/tickets - create a ticket for a specific race
adminRouter.post("/races/:id/tickets", requireAdmin, async (req, res, next) => {
  try {
    const raceID = Number(req.params.id);
  
    if (!isPositiveInt(raceID)) {
      res.status(400).json({ error: "Invalid race ID"})
      return;
    }

    const { event_day, quantity, row, section, price, location } = req.body?? {};
    
    if (!isValidDay(event_day) || !isPositiveInt(quantity) || !isNonEmpty(section) || !isNonEmpty(location)) {
      res.status(400).json({error : "Invalid body"});
      return;
    }

    if (typeof price !== "number" || price < 0) {
      res.status(400).json({error : "Invalid price"});
      return;
    }

    const { rows } = await query(
      `INSERT INTO tickets (race_id, event_day, quantity, row, section, price, location)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [raceID, event_day, quantity, row ?? null, section, price, location]
    )

    res.status(201).json(rows[0]);
  } catch (err) {
      next(err);
  }
});

// READ
// GET api/admin/races - get all races
adminRouter.get("/races", requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await query<Race>("SELECT * FROM race ORDER BY start_date");
    res.json(rows);
  } catch (err) {
      next(err);
  }
});

// GET api/admin/races/:id - get a specific race
adminRouter.get("/races/:id", requireAdmin, async (req, res, next) => {
  try {
    const raceID = Number(req.params.id);
    if (!isPositiveInt(raceID)) {
        res.status(400).json({ error: "Invalid race ID" });
        return;
    }

    const { rows } = await query<Race>("SELECT * FROM race WHERE id = $1", [raceID]);

    if (rows.length === 0) {
        res.status(404).json({ error: "Race not found" });
        return;
    }

    res.json(rows[0]);
  } catch (err) {
      next(err);
  }
});

// GET api/admin/races/:id/tickets  - get tickets for a race, with optional day parameter for a single day (?day=YYYY-MM-DD)
adminRouter.get("/races/:id/tickets", requireAdmin, async (req, res, next) => {
  try {
    const raceID = Number(req.params.id);
    if (!isPositiveInt(raceID)) {
        res.status(400).json({ error: "Invalid race ID" });
        return;
    }

    const day = req.query.day;
    if (day !== undefined && (typeof day !== "string" || !isValidDay(day))) {
        res.status(400).json({ error: "Day must be a date in YYYY-MM-DD format" });
        return;
    }

    // so an unknown race gives a 404 instead of an empty list
    const race = await query("SELECT 1 FROM race WHERE id = $1", [raceID]);
    if (race.rows.length === 0) {
        res.status(404).json({ error: "Race not found" });
        return;
    }

    // admin can view sold out listings
    const { rows } = day
      ? await query<Ticket>("SELECT * FROM tickets WHERE race_id = $1 AND event_day = $2", [raceID, day])
      : await query<Ticket>("SELECT * FROM tickets WHERE race_id = $1", [raceID]);

    res.json(rows);
  } catch (err) {
      next(err);
  } 
});

// UPDATE
// PUT api/admin/races/:id - modify an existing race
adminRouter.put("/races/:id", requireAdmin, async (req, res, next) => {
  try {
    const raceID = Number(req.params.id);

    if (!isPositiveInt(raceID)) {
        res.status(400).json({ error: "Invalid race ID" });
        return;
    }

    const { race_name, city, start_date, end_date } = req.body ?? {};

    if (!race_name || !city || !isValidDay(start_date) || !isValidDay(end_date)) {
      res.status(400).json({error : "Invalid body"});
      return
    }

    if(new Date(start_date) > new Date(end_date)) {
      res.status(400).json({error : "Invalid date range"});
      return
    }

    const { rows } = await query(
      `UPDATE race
      SET race_name = $1,
          city = $2,
          start_date = $3,
          end_date = $4
      WHERE id = $5
      RETURNING *`,
      [race_name, city, start_date, end_date, raceID]
    )

    if (rows.length === 0) {
      res.status(404).json({error : "Race not found"})
      return;
    }

    res.json(rows[0]);
  } catch (err) {
      next(err);
  }
});

// PUT api/admin/tickets/:id - modify an existing ticket
adminRouter.put("/tickets/:id", requireAdmin, async (req, res, next) => {
  try {
    const ticketID = Number(req.params.id);
    
    if (!isPositiveInt(ticketID)) {
      res.status(400).json({ error: "Invalid ticket ID"})
      return;
    }

    const { event_day, quantity, row, section, price, location } = req.body?? {};

    if (!isValidDay(event_day) || !isPositiveInt(quantity) || !isNonEmpty(section) || !isNonEmpty(location)) {
      res.status(400).json({error : "Invalid body"});
      return;
    }

    if (typeof price !== "number" || price < 0) {
      res.status(400).json({error : "Invalid price"});
      return;
    }

    const { rows } = await query(
      `UPDATE tickets
      SET event_day = $1,
          quantity = $2,
          row = $3,
          section = $4,
          price = $5,
          location = $6
      WHERE id = $7
      RETURNING *`,
      [event_day, quantity, row ?? null, section, price, location, ticketID]
    );

    if (rows.length === 0) {
      res.status(404).json({error : "Ticket not found"})
      return;
    }

    res.json(rows[0]);
  } catch (err) {
      next (err);
  }
});

// DELETE
// DELETE api/admin/races/:id - delete a race
adminRouter.delete("/races/:id", requireAdmin, async (req, res, next) => {
  try {
    const raceID = Number(req.params.id);

    if (!isPositiveInt(raceID)) {
        res.status(400).json({ error: "Invalid race ID" });
        return;
    }

    await withTransaction(async (client) => {
      // lock race so that tickets cant be added before deletion
      await client.query("SELECT * FROM race WHERE id = $1 FOR UPDATE", [raceID]);
      
      await client.query('DELETE FROM tickets WHERE race_id = $1', [raceID]);

      const { rows: [race] } = await client.query(`DELETE FROM race WHERE id = $1 RETURNING id`, [raceID])

      if(!race) {
        throw new AdminError(404, "Race not found");
      }
    });

    res.status(200).json({ message: 'Race deleted' });
  } catch (err) {
      if (err instanceof AdminError) {
        res.status(err.status).json({ error: err.message});
        return;
      }
      next(err);
  }
});

// DELETE api/admin/tickets/:id - delete a ticket 
adminRouter.delete("/tickets/:id", requireAdmin, async (req, res, next) => {
  try {
    const ticketID = Number(req.params.id);

    if (!isPositiveInt(ticketID)) {
        res.status(400).json({ error: "Invalid ticket ID" });
        return;
    }

    const { rows: [ticket]} = await query('DELETE FROM tickets WHERE id = $1 RETURNING id', [ticketID])

    if(!ticket) {
      res.status(404).json({error : "Ticket not found"});
      return;
    }

    res.status(200).json({ message: 'Ticket deleted' });
  } catch (err) {
      next(err);
  }
});