"use client";

/**
 * components/dashboard/personal/agency/PrivacySummary.tsx
 *
 * What the choices on the check page come to: how much each person will
 * have, and which homes several people will see.
 */

import { useState } from "react";
import type { AgencyPerson, AgencyTeam } from "../../../../lib/api/agency";
import { NO_WORK, type SharedHome, type WorkCount, type WorkFilter } from "../../../../lib/agency/privacyPlan";
import { COLORS, SPACE, TYPE } from "../../theme";
import { TextAction } from "../../ui";
import { BODY, NAME, ROW, countOf } from "./rows";

const PEOPLE_SHOWN = 10;
const HOMES_SHOWN = 10;
const HOMES_ADDED = 50;
const TITLES_SHOWN = 3;
const HEADING = { ...TYPE.subTitle, color: COLORS.ink } as const;
const ROW_CLASS = "py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1";

const hasWork = ({ clients, other }: WorkCount): boolean => clients + other > 0;
const describeCount = ({ clients, other }: WorkCount): string => `${countOf(clients, "client", "clients")}, ${countOf(other, "other record", "other records")}`;

interface PeopleCountsProps {
  team: readonly AgencyPerson[];
  teams: readonly AgencyTeam[];
  counts: ReadonlyMap<string | null, WorkCount>;
  /** Shows the work of one person, or of nobody, in the list below. */
  onShow: (filter: WorkFilter) => void;
}

/** What somebody sees besides their own work. */
function describeReach(person: AgencyPerson, teams: readonly AgencyTeam[]): string {
  if (person.role === "owner") return " Owner, sees everything.";
  const team = person.is_manager ? teams.find(({ id }) => id === person.team_id) : undefined;
  return team === undefined ? "" : ` Manager, also sees the work of ${team.name}.`;
}

export function PeopleCounts({ team, teams, counts, onShow }: PeopleCountsProps) {
  const [isAll, setIsAll] = useState(false);
  const nobodys = counts.get(null) ?? NO_WORK;
  const shown = isAll ? team : team.slice(0, PEOPLE_SHOWN);
  return (
    <section aria-label="How much each person will have">
      <h4 className="mb-1" style={HEADING}>How much each person will have</h4>
      <ul>
        <li className={ROW_CLASS}>
          <div className="min-w-0">
            <p style={NAME}>Nobody</p>
            <p style={BODY}>{hasWork(nobodys) ? `${describeCount(nobodys)}. Only owners will see ${nobodys.clients + nobodys.other === 1 ? "it" : "them"}.` : "Everything has a person."}</p>
          </div>
          {hasWork(nobodys) && <TextAction className="min-h-[44px]" onClick={() => onShow("nobody")}>Show<span className="sr-only"> what nobody has</span></TextAction>}
        </li>
        {shown.map((person) => {
          const count = counts.get(person.id) ?? NO_WORK;
          return (
            <li key={person.id} className={ROW_CLASS} style={ROW}>
              <div className="min-w-0">
                <p className="break-words" style={NAME}>{person.name || person.email}{person.is_you ? " (you)" : ""}</p>
                {person.name && <p className="break-words" style={BODY}>{person.email}</p>}
                <p style={BODY}>{describeCount(count)}.{describeReach(person, teams)}</p>
              </div>
              {hasWork(count) && <TextAction className="min-h-[44px]" onClick={() => onShow({ personId: person.id })}>Show<span className="sr-only"> the work of {person.name || person.email}</span></TextAction>}
            </li>
          );
        })}
      </ul>
      {team.length > PEOPLE_SHOWN && <TextAction className="min-h-[44px]" onClick={() => setIsAll(!isAll)}>{isAll ? "Show fewer people" : `Show all ${team.length} people`}</TextAction>}
    </section>
  );
}

/** "Ann Poe (Sam Doe, 12 Oak St)": who, and through which of their work. */
function describeOpener(name: string, titles: readonly string[]): string {
  const more = titles.length - TITLES_SHOWN;
  return `${name} (${titles.slice(0, TITLES_SHOWN).join(", ")}${more > 0 ? ` and ${more} more` : ""})`;
}

export function SharedHomes({ homes, names }: { homes: readonly SharedHome[]; names: ReadonlyMap<string, string> }) {
  const [limit, setLimit] = useState(HOMES_SHOWN);
  return (
    <section aria-label="Properties that several people will see" className={SPACE.stack}>
      <h4 style={HEADING}>Properties that several people will see</h4>
      <p style={BODY}>
        {homes.length === 0
          ? "No property is in the work of two people."
          : `${homes.length === 1 ? "1 property is" : `${homes.length.toLocaleString("en-US")} properties are`} in the work of two or more people. Each of them will see that home's figures and mortgage. To change that, give the work to one person.`}
      </p>
      {homes.length > 0 && (
        <ul>
          {homes.slice(0, limit).map((home) => (
            <li key={home.id} className="py-3" style={ROW}>
              <p className="break-words" style={NAME}>{home.address ?? "Property without an address"}</p>
              <p className="break-words" style={BODY}>{home.people.map(({ personId, titles }) => describeOpener(names.get(personId) ?? "", titles)).join(" and ")}</p>
            </li>
          ))}
        </ul>
      )}
      {homes.length > limit && <div><TextAction className="min-h-[44px]" onClick={() => setLimit(limit + HOMES_ADDED)}>Show {Math.min(HOMES_ADDED, homes.length - limit)} more properties</TextAction></div>}
    </section>
  );
}
