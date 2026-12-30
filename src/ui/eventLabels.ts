import type { SessionEvent } from '../domain/events';
import { strings } from './strings.ar';

export function getEventLabel(event: SessionEvent): string {
  switch (event.type) {
    case 'START':
      return strings.events.start;
    case 'RHYTHM':
      return strings.events.rhythm;
    case 'SHOCK':
      return strings.events.shock;
    case 'EPINEPHRINE':
      return strings.events.adrenaline;
    case 'ANTIARRHYTHMIC':
      return event.payload.drug === 'AMIODARONE'
        ? strings.events.amiodarone
        : strings.events.lidocaine;
    case 'AIRWAY':
      return strings.events.airway;
    case 'ETCO2':
      return strings.events.etco2;
    case 'CAUSE_CHECK':
      return strings.events.causes;
    case 'ROSC':
      return strings.events.rosc;
    case 'END':
      return strings.events.end;
  }
}
