import { Calendar } from '@bareframe/react';

export default function Example() {
  return <Calendar aria-label="Appointment" isDateUnavailable={(d) => { const day = new Date(d.toString()).getDay(); return day === 0 || day === 6; }} />;
}
