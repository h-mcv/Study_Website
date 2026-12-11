export type CalendarExportEvent={id:string;date:string;title:string;start?:string;end?:string};
export function examCalendar(events:readonly CalendarExportEvent[]) {
    const safeText = (value:unknown) => String(value).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n').replace(/\r/g, '');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//StudyLC//Exam timetable//EN','CALSCALE:GREGORIAN'];
    for (const event of events) {
        const date = event.date.replaceAll('-', '');
        const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
        lines.push('BEGIN:VEVENT', 'UID:' + safeText(event.id) + '@studylc', 'DTSTAMP:' + stamp,
            event.start ? 'DTSTART:' + dublinUtc(event.date, event.start) : 'DTSTART;VALUE=DATE:' + date,
            ...(event.end ? ['DTEND:' + dublinUtc(event.date, event.end)] : []),
            'SUMMARY:' + safeText(event.title), 'END:VEVENT');
    }
    const encoder = new TextEncoder();
    return [...lines, 'END:VCALENDAR'].map(line => {
        let folded = '';
        let bytes = 0;
        for (const char of line) {
            const size = encoder.encode(char).length;
            if (bytes + size > 75) { folded += '\r\n '; bytes = 1; }
            folded += char;
            bytes += size;
        }
        return folded;
    }).join('\r\n') + '\r\n';
}

function dublinUtc(date:string, time:string) {
    const utc = new Date(date + 'T' + time + ':00Z');
    const format = new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Dublin', timeZoneName: 'longOffset'});
    const offset = format.formatToParts(utc).find(part => part.type === 'timeZoneName')?.value??'GMT';
    const parts = offset.match(/([+-])(\d+):(\d+)/);
    const minutes = parts ? (Number(parts[2]) * 60 + Number(parts[3])) * (parts[1] === '-' ? -1 : 1) : 0;
    return new Date(+utc - minutes * 60000).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

