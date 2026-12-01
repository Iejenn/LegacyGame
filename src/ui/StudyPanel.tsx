// Top of the Study tab: what you're studying and what you've earned.

import { studyProgress } from '../engine/education';
import type { GameState } from '../engine/types';

export function StudyPanel({ state }: { state: GameState }) {
  const rows = studyProgress(state);
  return (
    <div className="job">
      {rows.length === 0 ? (
        <div className="job-line">
          Education opens doors: a diploma for college, a bootcamp for IT jobs, culinary school for the top kitchens, a
          degree for the top of every ladder. Classes are weekday evenings at 18:00.
        </div>
      ) : (
        rows.map(({ course, done, graduated }) => (
          <div key={course.id} className="job-perf">
            <span className="study-name">
              {course.icon} {course.name}
            </span>
            <div className="bar">
              <div className="bar-fill" style={{ width: `${(done / course.sessions) * 100}%` }} />
            </div>
            <strong>{graduated ? '✓' : `${done}/${course.sessions}`}</strong>
          </div>
        ))
      )}
    </div>
  );
}
