import {dateTime} from '../../format'
import {status, t} from '../../i18n'
import type {Job360Ctx} from './useJob360'

export default function TimelineTab({d}: Job360Ctx) {
  return <div className="two timelineCols">
    <section>
      <h3>{t('Operational milestones')}</h3>
      <div className="timeline">
        {d.milestones.length === 0 && <p className="muted">{t('No milestones yet.')}</p>}
        {d.milestones.map(x => <div className="timelineItem" key={x.id}>
          <span className="dot"></span>
          <div><b>{x.event_code}</b><p>{x.location || t('No location')} · {status(x.status)}</p><small>{t('Planned')} {dateTime(x.planned_at)} · {t('Actual')} {dateTime(x.actual_at)}</small></div>
        </div>)}
      </div>
    </section>
    <section>
      <h3>{t('Audit activity')}</h3>
      <div className="timeline">
        {d.timeline.length === 0 && <p className="muted">{t('No audit activity yet.')}</p>}
        {d.timeline.map(x => <div className="timelineItem" key={x.id}>
          <span className="dot auditDot"></span>
          <div><b>{x.action} · {x.entity_type}</b><p>{t('Record #{id}', {id: x.entity_id})}</p><small>{dateTime(x.created_at)}</small></div>
        </div>)}
      </div>
    </section>
  </div>
}
