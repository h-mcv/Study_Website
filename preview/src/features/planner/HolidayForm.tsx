import { NativeButton, NativeInput, NativeSelect } from '../../ui/native-controls';
import {dateKey} from '../exam-prep/prep-model.ts';
import type {Holiday} from './planner-model';
import type {SavePlanner} from './PlannerWorkspace';
const valueOf=(form:FormData,key:string)=>String(form.get(key)??'');
export function HolidayForm({ holiday, save, close }: { holiday?: Holiday; save: SavePlanner; close: () => void }) {
  const today = dateKey();
  return (
    <form className="planner-form" onSubmit={async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      if (await save({
        kind: 'save-holiday', ...(holiday ? { id: holiday.id } : {}),
        title: valueOf(form, 'title'), start: valueOf(form, 'start'), end: valueOf(form, 'end'),
        category: form.get('category') === 'dayoff' ? 'dayoff' : 'holiday'
      })) close();
    }}>
      <h4>{holiday ? 'Edit dates away' : 'Add dates away'}</h4>
      <label>Holiday name<NativeInput name="title" defaultValue={holiday?.name} required maxLength={160} /></label>
      <div className="planner-fields">
        <label>Holiday start<NativeInput name="start" type="date" defaultValue={holiday?.start ?? today} required /></label>
        <label>Holiday end<NativeInput name="end" type="date" defaultValue={holiday?.end ?? today} required /></label>
      </div>
      <label>Pause<NativeSelect name="category" defaultValue={holiday?.kind ?? 'holiday'}>
        <option value="holiday">Holiday</option><option value="dayoff">School day off</option>
      </NativeSelect></label>
      <div className="study-actions"><NativeButton type="submit">Save dates away</NativeButton><NativeButton type="button" onClick={close}>Cancel</NativeButton></div>
    </form>
  );
}

