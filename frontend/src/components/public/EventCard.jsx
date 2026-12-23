import { Link } from 'react-router-dom';
import { Calendar, MapPin, ArrowRight, Users } from 'lucide-react';
import Badge from '../common/Badge';
import { formatDate, isEventRegistrationOpen } from '../../utils/dateUtils';

export default function EventCard({ event }) {
  const regState = isEventRegistrationOpen(event);

  return (
    <article className="group bg-[#141417] border border-white/10 hover:border-[#f5a623]/60 transition-all rounded-2xl overflow-hidden flex flex-col shadow-lg">
      <Link to={`/events/${event.slug}`} className="block relative aspect-[16/9] bg-black overflow-hidden border-b border-white/10">
        {event.banner ? (
          <img
            src={event.banner}
            alt={event.title}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-black text-zinc-400 font-mono text-xs uppercase tracking-widest">
            {event.title.slice(0, 24)}
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <Badge variant={regState.open ? 'solid' : 'outline'}>
            {regState.open ? 'Registration Open' : regState.reason}
          </Badge>
        </div>
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-4 text-xs text-zinc-400 mb-2.5">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#f5a623]" />
            {formatDate(event.eventDate)}
          </span>
          <span className="inline-flex items-center gap-1.5 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#e91e8c]" />
            <span className="truncate">{event.venue}</span>
          </span>
        </div>

        <Link to={`/events/${event.slug}`}>
          <h3 className="text-lg font-bold text-white leading-snug group-hover:text-[#f5a623] transition-colors">
            {event.title}
          </h3>
        </Link>

        <p className="mt-2 text-sm text-zinc-400 line-clamp-2 leading-relaxed flex-1">
          {event.description}
        </p>

        <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="text-xs text-zinc-400 inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-zinc-400" />
            {event.maxParticipants > 0 ? (
              <span>
                <strong className="text-white">{event.availableSeats ?? event.maxParticipants}</strong> /{' '}
                {event.maxParticipants} seats left
              </span>
            ) : (
              <span>Open capacity</span>
            )}
          </div>

          <Link
            to={`/events/${event.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5a623] hover:text-[#e91e8c] transition-colors"
          >
            Details &amp; Register
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
