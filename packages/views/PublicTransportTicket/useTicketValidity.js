/**
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { useState, useEffect, useMemo } from 'react';

import { DateTime } from 'luxon';

/**
 * Mögliche Gültigkeitszustände eines Tickets.
 * @readonly
 * @enum {string}
 */
export const TicketStatus = Object.freeze({
    /** Das Ticket ist aktuell gültig. */
    valid: 'valid',
    /** Die Gültigkeit des Tickets hat noch nicht begonnen. */
    notYetValid: 'notYetValid',
    /** Die Gültigkeit des Tickets ist abgelaufen. */
    expired: 'expired',
    /** Die Gültigkeit ist nicht bekannt, z. B. weil Beginn oder Ende fehlen. */
    unknown: 'unknown',
});

/**
 * Intervall in Millisekunden, in dem die Gültigkeit neu berechnet wird.
 */
const updateInterval = 60 * 1000;

/**
 * @typedef TicketValidity
 * @property {TicketStatus} status Gültigkeitszustand des Tickets
 * @property {number|null} progress Anteil der bereits verstrichenen Gültigkeit zwischen 0 und 1; null, wenn unbekannt
 * @property {number|null} days Je nach Zustand: verbleibende Tage (gültig), Tage bis zum Beginn (noch nicht gültig)
 *   oder Tage seit dem Ablauf (abgelaufen); angefangene Tage zählen als ganze Tage. null, wenn unbekannt.
 */

/**
 * Berechnet die Gültigkeit eines Tickets zu einem bestimmten Zeitpunkt.
 *
 * @param {DateTime|null|undefined} validFrom Beginn der Gültigkeit
 * @param {DateTime|null|undefined} validTo Ende der Gültigkeit
 * @param {DateTime} now Zeitpunkt, zu dem die Gültigkeit berechnet wird
 * @returns {TicketValidity} Gültigkeit des Tickets
 */
export function getTicketValidity(validFrom, validTo, now) {
    if (!validFrom?.isValid || !validTo?.isValid || validTo <= validFrom) {
        return { status: TicketStatus.unknown, progress: null, days: null };
    }

    if (now < validFrom) {
        return {
            status: TicketStatus.notYetValid,
            progress: 0,
            days: Math.ceil(validFrom.diff(now, 'days').days),
        };
    }

    if (now > validTo) {
        return {
            status: TicketStatus.expired,
            progress: 1,
            days: Math.ceil(now.diff(validTo, 'days').days),
        };
    }

    return {
        status: TicketStatus.valid,
        progress: now.diff(validFrom).toMillis() / validTo.diff(validFrom).toMillis(),
        days: Math.ceil(validTo.diff(now, 'days').days),
    };
}

/**
 * Liefert die Gültigkeit eines Tickets und berechnet sie regelmäßig neu,
 * damit sich der Zustand (z. B. von gültig zu abgelaufen) auch bei geöffneter Ansicht aktualisiert.
 *
 * @param {DateTime|null|undefined} validFrom Beginn der Gültigkeit
 * @param {DateTime|null|undefined} validTo Ende der Gültigkeit
 * @returns {TicketValidity} Gültigkeit des Tickets zum aktuellen Zeitpunkt
 * @example
 * const [, , ticketValidFrom, ticketValidTo] = usePublicTransportTicket();
 * const { status, progress, days } = useTicketValidity(ticketValidFrom, ticketValidTo);
 *
 * if (status === TicketStatus.valid) {
 *     console.log(`Noch ${days} Tage gültig, ${Math.round(progress * 100)} % verstrichen`);
 * }
 */
export default function useTicketValidity(validFrom, validTo) {
    const [now, setNow] = useState(() => DateTime.now());

    useEffect(
        () => {
            const interval = setInterval(() => setNow(DateTime.now()), updateInterval);
            return () => clearInterval(interval);
        },
        []
    );

    return useMemo(
        () => getTicketValidity(validFrom, validTo, now),
        [validFrom, validTo, now]
    );
}
