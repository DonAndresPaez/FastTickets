import { useEffect, useState, type SubmitEvent } from 'react'
import { http, getErrorMessage } from '../api/http'
import type { Race, Ticket } from '../types'

const emptyRace = { race_name: '', city: '', start_date: '', end_date: '' }
const emptyTicket = { event_day: '', quantity: '1', row: '', section: '', price: '', location: '' }
const inputClass = 'w-full px-4 py-2 rounded-lg border border-zinc-400 bg-white focus:outline-none focus:ring-2 focus:ring-[#e10600]'
const buttonClass = 'bg-[#e10600] hover:bg-red-700 text-white font-bold py-2.5 px-4 rounded text-sm uppercase tracking-wider transition-colors disabled:opacity-60 disabled:cursor-not-allowed'
const linkClass = 'text-sm font-semibold text-zinc-600 hover:text-zinc-900 underline disabled:opacity-60'

function AdminDashboard() {
  const [races, setRaces] = useState<Race[]>([])
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [selectedRace, setSelectedRace] = useState<Race | null>(null)
  const [raceForm, setRaceForm] = useState<typeof emptyRace | null>(null)
  const [ticketForm, setTicketForm] = useState<typeof emptyTicket | null>(null)
  const [raceId, setRaceId] = useState<number | null>(null)
  const [ticketId, setTicketId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [day, setDay] = useState('all')

  const loadRaces = async () => {
    const { data } = await http.get<Race[]>('/admin/races')
    setRaces(data)
  }

  const loadTickets = async (id: number) => {
    const { data } = await http.get<Ticket[]>(`/admin/races/${id}/tickets`)
    setTickets(data)
  }

  useEffect(() => {
    http.get<Race[]>('/admin/races')
      .then(({ data }) => setRaces(data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  const openRace = async (race: Race) => {
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const { data } = await http.get<Race>(`/admin/races/${race.id}`)
      await loadTickets(race.id)
      setSelectedRace(data)
      setRaceForm(null)
      setTicketForm(null)
      setSearch('')
      setDay('all')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const backToRaces = async () => {
    setSelectedRace(null)
    setTickets([])
    setTicketForm(null)
    setRaceForm(null)
    setSearch('')
    setError('')
    setNotice('')
    setLoading(true)
    try {
      await loadRaces()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const editRace = (race?: Race) => {
    setError('')
    setNotice('')
    setRaceId(race?.id ?? null)
    setRaceForm(race ? {
      race_name: race.race_name,
      city: race.city,
      start_date: race.start_date,
      end_date: race.end_date,
    } : { ...emptyRace })
  }

  const editTicket = (ticket?: Ticket) => {
    setError('')
    setNotice('')
    setTicketId(ticket?.id ?? null)
    setTicketForm(ticket ? {
      event_day: ticket.event_day,
      quantity: String(ticket.quantity),
      row: ticket.row ?? '',
      section: ticket.section,
      price: String(ticket.price),
      location: ticket.location,
    } : { ...emptyTicket, event_day: selectedRace?.start_date ?? '' })
  }

  const saveRace = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!raceForm) return
    setError('')
    setNotice('')
    const body = { ...raceForm, race_name: raceForm.race_name.trim(), city: raceForm.city.trim() }
    if (!body.race_name || !body.city || body.start_date > body.end_date) {
      setError('Enter a race name, city and valid date range')
      return
    }
    setLoading(true)
    try {
      if (raceId === null) {
        await http.post('/admin/races', body)
      } else {
        await http.put(`/admin/races/${raceId}`, body)
      }
      setRaceForm(null)
      setNotice(raceId === null ? 'Race created' : 'Race updated')
      await loadRaces()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const saveTicket = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!ticketForm || !selectedRace) return
    setError('')
    setNotice('')
    const body = {
      ...ticketForm,
      quantity: Number(ticketForm.quantity),
      price: Number(ticketForm.price),
      row: ticketForm.row.trim() || null,
      section: ticketForm.section.trim(),
      location: ticketForm.location.trim(),
    }
    if (!body.section || !body.location || !Number.isInteger(body.quantity) || body.quantity < 1 || body.quantity > 2147483647 || !ticketForm.price.trim() || !Number.isFinite(body.price) || body.price < 0 || body.price > 99999999.99) {
      setError('Enter a valid section, location, positive quantity and price')
      return
    }
    setLoading(true)
    try {
      if (ticketId === null) {
        await http.post(`/admin/races/${selectedRace.id}/tickets`, body)
      } else {
        await http.put(`/admin/tickets/${ticketId}`, body)
      }
      setTicketForm(null)
      setNotice(ticketId === null ? 'Ticket created' : 'Ticket updated')
      await loadTickets(selectedRace.id)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const deleteRace = async (race: Race) => {
    if (!window.confirm(`Delete ${race.race_name} and all its tickets? This also removes affected cart items and favorites.`)) return
    setLoading(true)
    setError('')
    setNotice('')
    try {
      await http.delete(`/admin/races/${race.id}`)
      setRaceForm(null)
      setNotice('Race deleted')
      await loadRaces()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const deleteTicket = async (ticket: Ticket) => {
    if (!selectedRace || !window.confirm(`Delete ticket #${ticket.id}? This also removes affected cart items and favorites.`)) return
    setLoading(true)
    setError('')
    setNotice('')
    try {
      await http.delete(`/admin/tickets/${ticket.id}`)
      setTicketForm(null)
      setNotice('Ticket deleted')
      await loadTickets(selectedRace.id)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const refresh = async () => {
    setLoading(true)
    setError('')
    setNotice('')
    try {
      if (selectedRace) {
        const { data } = await http.get<Race>(`/admin/races/${selectedRace.id}`)
        setSelectedRace(data)
        await loadTickets(selectedRace.id)
      } else {
        await loadRaces()
      }
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const filteredRaces = races.filter((race) => `${race.id} ${race.race_name} ${race.city}`.toLowerCase().includes(search.toLowerCase()))
  const filteredTickets = tickets.filter((ticket) =>
    (day === 'all' || ticket.event_day === day) &&
    `${ticket.id} ${ticket.section} ${ticket.row ?? ''} ${ticket.location}`.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      {selectedRace && <button disabled={loading} onClick={backToRaces} className={linkClass}>Back to races</button>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold uppercase tracking-wide">{selectedRace ? 'Manage Tickets' : 'Manage Races'}</h1>
          {selectedRace && <p className="text-sm text-zinc-600 mt-2">{selectedRace.race_name} · {selectedRace.city} · {selectedRace.start_date} – {selectedRace.end_date}</p>}
        </div>
        <div className="flex items-center gap-4">
          <button disabled={loading} onClick={refresh} className={linkClass}>Refresh</button>
          <button disabled={loading} onClick={() => selectedRace ? editTicket() : editRace()} className={buttonClass}>
            {selectedRace ? 'Add Ticket' : 'Add Race'}
          </button>
        </div>
      </div>
      <hr className="border-zinc-300" />
      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
      {notice && <p role="status" className="text-sm font-medium text-green-700">{notice}</p>}
      {raceForm && !selectedRace && (
        <form onSubmit={saveRace} className="bg-white rounded-lg border border-zinc-300 p-6 space-y-4">
          <h2 className="text-xl font-bold uppercase">{raceId === null ? 'Create Race' : `Edit Race #${raceId}`}</h2>
          <fieldset disabled={loading} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-2 text-sm font-medium">
              <span>Race name</span>
              <input required value={raceForm.race_name} onChange={(e) => setRaceForm({ ...raceForm, race_name: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>City</span>
              <input required value={raceForm.city} onChange={(e) => setRaceForm({ ...raceForm, city: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Start date</span>
              <input required type="date" value={raceForm.start_date} onChange={(e) => setRaceForm({ ...raceForm, start_date: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>End date</span>
              <input required type="date" min={raceForm.start_date} value={raceForm.end_date} onChange={(e) => setRaceForm({ ...raceForm, end_date: e.target.value })} className={inputClass} />
            </label>
          </fieldset>
          <div className="flex items-center gap-4">
            <button type="submit" disabled={loading} className={buttonClass}>Save Race</button>
            <button type="button" disabled={loading} onClick={() => setRaceForm(null)} className={linkClass}>Cancel</button>
          </div>
        </form>
      )}
      {ticketForm && selectedRace && (
        <form onSubmit={saveTicket} className="bg-white rounded-lg border border-zinc-300 p-6 space-y-4">
          <h2 className="text-xl font-bold uppercase">{ticketId === null ? 'Create Ticket' : `Edit Ticket #${ticketId}`}</h2>
          <fieldset disabled={loading} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-2 text-sm font-medium">
              <span>Event day</span>
              <input required type="date" value={ticketForm.event_day} onChange={(e) => setTicketForm({ ...ticketForm, event_day: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Quantity available</span>
              <input required type="number" min="1" max="2147483647" step="1" value={ticketForm.quantity} onChange={(e) => setTicketForm({ ...ticketForm, quantity: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Price ($)</span>
              <input required type="number" min="0" max="99999999.99" step="0.01" value={ticketForm.price} onChange={(e) => setTicketForm({ ...ticketForm, price: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Section</span>
              <input required value={ticketForm.section} onChange={(e) => setTicketForm({ ...ticketForm, section: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Row (optional)</span>
              <input value={ticketForm.row} onChange={(e) => setTicketForm({ ...ticketForm, row: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Location on track</span>
              <input required value={ticketForm.location} onChange={(e) => setTicketForm({ ...ticketForm, location: e.target.value })} className={inputClass} />
            </label>
          </fieldset>
          <p className="text-xs text-zinc-600">The backend requires a positive quantity when saving a ticket.</p>
          <div className="flex items-center gap-4">
            <button type="submit" disabled={loading} className={buttonClass}>Save Ticket</button>
            <button type="button" disabled={loading} onClick={() => setTicketForm(null)} className={linkClass}>Cancel</button>
          </div>
        </form>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <input aria-label={selectedRace ? 'Search tickets' : 'Search races'} placeholder={selectedRace ? 'Search tickets...' : 'Search races...'} value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputClass} sm:max-w-sm`} />
        {selectedRace && (
          <select aria-label="Filter by event day" value={day} onChange={(e) => setDay(e.target.value)} className={`${inputClass} sm:max-w-xs`}>
            <option value="all">All days</option>
            {[...new Set(tickets.map((ticket) => ticket.event_day))].sort().map((date) => <option key={date} value={date}>{date}</option>)}
          </select>
        )}
      </div>
      {loading && <p role="status" className="text-sm text-zinc-600">Loading...</p>}
      <div className="overflow-x-auto rounded-lg border border-zinc-300 bg-white">
        {selectedRace ? (
          <table className="w-full text-sm text-left">
            <thead className="bg-[#2d2d37] text-white">
              <tr>{['ID', 'Day', 'Section', 'Row', 'Location', 'Quantity', 'Price', 'Actions'].map((name) => <th key={name} className="px-4 py-3 whitespace-nowrap">{name}</th>)}</tr>
            </thead>
            <tbody>
              {filteredTickets.map((ticket) => (
                <tr key={ticket.id} className="border-b border-zinc-200 hover:bg-zinc-50">
                  <td className="px-4 py-3">{ticket.id}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{ticket.event_day}</td>
                  <td className="px-4 py-3">{ticket.section}</td>
                  <td className="px-4 py-3">{ticket.row ?? '—'}</td>
                  <td className="px-4 py-3">{ticket.location}</td>
                  <td className="px-4 py-3">{ticket.quantity === 0 ? '0 (Sold out)' : ticket.quantity}</td>
                  <td className="px-4 py-3">${Number(ticket.price).toFixed(2)}</td>
                  <td className="px-4 py-3 whitespace-nowrap space-x-3">
                    <button disabled={loading} onClick={() => editTicket(ticket)} className={linkClass}>Edit</button>
                    <button disabled={loading} onClick={() => deleteTicket(ticket)} className="text-red-600 hover:text-red-800 font-semibold disabled:opacity-60">Delete</button>
                  </td>
                </tr>
              ))}
              {!loading && filteredTickets.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-zinc-500">No tickets found</td></tr>}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-[#2d2d37] text-white">
              <tr>{['ID', 'Race', 'City', 'Start Date', 'End Date', 'Actions'].map((name) => <th key={name} className="px-4 py-3 whitespace-nowrap">{name}</th>)}</tr>
            </thead>
            <tbody>
              {filteredRaces.map((race) => (
                <tr key={race.id} className="border-b border-zinc-200 hover:bg-zinc-50">
                  <td className="px-4 py-3">{race.id}</td>
                  <td className="px-4 py-3 font-semibold">{race.race_name}</td>
                  <td className="px-4 py-3">{race.city}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{race.start_date}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{race.end_date}</td>
                  <td className="px-4 py-3 whitespace-nowrap space-x-3">
                    <button disabled={loading} onClick={() => openRace(race)} className="text-[#e10600] font-semibold hover:underline disabled:opacity-60">Tickets</button>
                    <button disabled={loading} onClick={() => editRace(race)} className={linkClass}>Edit</button>
                    <button disabled={loading} onClick={() => deleteRace(race)} className="text-red-600 hover:text-red-800 font-semibold disabled:opacity-60">Delete</button>
                  </td>
                </tr>
              ))}
              {!loading && filteredRaces.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-zinc-500">No races found</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </main>
  )
}

export default AdminDashboard
