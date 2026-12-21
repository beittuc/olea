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

import { createContext, useEffect, useContext, useMemo, useCallback } from 'react'

import { useTheme } from 'react-native-paper';

import { DateTime } from 'luxon';

import { useSecureStoredState } from '../../libraries/stored-state';
import { useLanguage, useStagingServer } from '../../libraries/core';
import { useAccessToken } from '../context-user';

import CollektorVersion2ApiProvider from './CollektorVersion2ApiProvider';
import { TicketNotFoundError } from './ProviderErrors';

/**
 * @typedef Ticket
 * @property {string} barcode URL oder Data-URI für den Ticketbarcode als Bild
 * @property {string} owner Name der Inhaberin bzw. des Inhabers
 * @property {string} validFrom Beginn der Gültigkeit als ISO-8601-String
 * @property {string} validTo Ende der Gültigkeit als ISO-8601-String
 */

/**
 * @typedef PublicTransportTicketContext
 * @property {string|null} ticketBarcode Barcode des Tickets als Data-URI oder URL
 * @property {string|null} ticketOwner Name der Inhaberin bzw. des Inhabers
 * @property {DateTime|null} ticketValidFrom Beginn der Gültigkeit
 * @property {DateTime|null} ticketValidTo Ende der Gültigkeit
 * @property {(() => Promise<void>)|undefined} refreshTicket Lädt das Ticket neu; undefined, solange kein Access-Token vorliegt.
 *   Hat der Nutzer kein Ticket, wird das gespeicherte Ticket entfernt. Fehler werden an den Aufrufer weitergereicht.
 */

const ticketBarcodeStoreKey = 'publictransportticket.ticketBarcode';
const ticketOwnerStoreKey = 'publictransportticket.ticketOwner';
const ticketValidFromStoreKey = 'publictransportticket.ticketValidFrom';
const ticketValidToStoreKey = 'publictransportticket.ticketValidTo';

const PublicTransportTicketContext = createContext();

/**
 * Stellt den Kontext des ÖPNV-Ticket-Moduls bereit.
 * Lädt das Ticket des angemeldeten Nutzers über den Kollektor und legt es verschlüsselt ab,
 * damit es auch ohne Internetverbindung angezeigt werden kann.
 *
 * Die API-URL wird aus `theme.appSettings.modules.publicTransportTicket.api` gelesen
 * (`production` bzw. `staging`, je nach aktivem Staging-Server).
 *
 * @param {object} props
 * @param {React.ReactNode} props.children Komponenten, die Zugriff auf den Ticket-Kontext erhalten
 * @returns {JSX.Element}
 */
function PublicTransportTicketContextProvider({ children }) {
    const componentName = PublicTransportTicketContextProvider.name;
    const theme = useTheme();
    const isStagingServerActive = useStagingServer();
    const language = useLanguage();
    const accessToken = useAccessToken();

    // Einstellungen für das ÖPNV-Ticket-Moduls
    const publicTransportTicketSettings = theme?.appSettings?.modules?.publicTransportTicket;
    // Einstellungen für die API-Provider
    const publicTransportTicketApiSettings = publicTransportTicketSettings?.api;
    // Soll der Staging-Provider verwendet werden?
    const publicTransportTicketApiProviderSettings = isStagingServerActive
        // Wenn ja, werden die Staging Provider-Einstellungen geladen
        ? publicTransportTicketApiSettings?.staging
        // Wenn nein, werden die productiven Provider-Einstellungen geladen
        : publicTransportTicketApiSettings?.production;
    // Basis URL der API
    const publicTransportTicketApiBaseUrl = publicTransportTicketApiProviderSettings?.url;

    const apiProvider = useMemo(
        () =>
            CollektorVersion2ApiProvider.from(
                publicTransportTicketApiBaseUrl,
                language,
                accessToken,
            ),
        [publicTransportTicketApiBaseUrl, language, accessToken]
    )

    const [ticketBarcode, setTicketBarcode] = useSecureStoredState(ticketBarcodeStoreKey, null);
    const [ticketOwner, setTicketOwner] = useSecureStoredState(ticketOwnerStoreKey, null);
    // Die Gültigkeit wird als ISO-String gespeichert und erst beim Auslesen in ein Luxon-DateTime umgewandelt,
    // weil useSecureStoredState Werte per JSON ablegt und ein DateTime nach einem App-Neustart nur noch als String vorliegt.
    // Diese Lösung ist suboptimal, weil der Kontext die Umwandlung selbst übernehmen muss. Sie wird genutzt, bis
    // useSecureStoredState eigene serialize-/deserialize-Funktionen unterstützt (siehe TODO am JSDoc von
    // useSecureStoredState in packages/libraries/stored-state/index.js). Danach kann die Umwandlung dorthin wandern.
    const [ticketValidFromIso, setTicketValidFrom] = useSecureStoredState(ticketValidFromStoreKey, null);
    const [ticketValidToIso, setTicketValidTo] = useSecureStoredState(ticketValidToStoreKey, null);

    const ticketValidFrom = useMemo(
        () => ticketValidFromIso ? DateTime.fromISO(ticketValidFromIso) : null,
        [ticketValidFromIso]
    );
    const ticketValidTo = useMemo(
        () => ticketValidToIso ? DateTime.fromISO(ticketValidToIso) : null,
        [ticketValidToIso]
    );

    const refreshTicket = useCallback(
        apiProvider && accessToken
            ? () => apiProvider.getTicket()
                .then(
                    ticket => {
                        setTicketBarcode(ticket?.barcode ?? null);
                        setTicketOwner(ticket?.owner ?? null);
                        setTicketValidFrom(ticket?.validFrom ?? null);
                        setTicketValidTo(ticket?.validTo ?? null);
                        console.debug(componentName, ':', 'Get ticket barcode', ':', ticket.barcode);
                    }
                )
                .catch(
                    error => {
                        // Hat der Nutzer kein Ticket (mehr), wird das gespeicherte Ticket entfernt.
                        // Bei anderen Fehlern (z. B. offline) bleibt das gespeicherte Ticket erhalten.
                        if (error instanceof TicketNotFoundError) {
                            setTicketBarcode(null);
                            setTicketOwner(null);
                            setTicketValidFrom(null);
                            setTicketValidTo(null);
                            console.debug(componentName, ':', 'User has no ticket, clear stored ticket');
                        }

                        throw error;
                    }
                )
            : undefined
        ,
        [apiProvider, accessToken, componentName]
    )

    useEffect(
        () => {
            refreshTicket?.()
                ?.catch(error => console.debug(componentName, ':', 'can`t refresh ticket', ':', error));
        },
        [refreshTicket]
    );

    return (
        <PublicTransportTicketContext.Provider
            value={{
                ticketBarcode,
                ticketOwner,
                ticketValidFrom,
                ticketValidTo,
                refreshTicket,
            }}
        >
            {children}
        </PublicTransportTicketContext.Provider>
    );
}

/**
 * Liefert den gesamten Kontext des ÖPNV-Ticket-Moduls zurück.
 *
 * @returns {PublicTransportTicketContext} Kontext des ÖPNV-Ticket-Moduls
 * @example
 * const { ticketBarcode, refreshTicket } = usePublicTransportTicketContext();
 */
function usePublicTransportTicketContext() {
    return useContext(PublicTransportTicketContext);
}

/**
 * Liefert das gespeicherte ÖPNV-Ticket und eine Funktion zum Neuladen als Array zurück.
 *
 * @returns {[
 *     ticketBarcode: string|null|undefined,
 *     ticketOwner: string|null|undefined,
 *     ticketValidFrom: DateTime|null|undefined,
 *     ticketValidTo: DateTime|null|undefined,
 *     refreshTicket: (() => Promise<void>)|undefined,
 * ]} Barcode, Inhaber:in, Beginn und Ende der Gültigkeit sowie eine Funktion zum Neuladen des Tickets
 * @example
 * const [
 *     ticketBarcode,
 *     ticketOwner,
 *     ticketValidFrom,
 *     ticketValidTo,
 *     refreshTicket,
 * ] = usePublicTransportTicket();
 *
 * useEffect(
 *     () => {
 *         refreshTicket?.();
 *     },
 *     [refreshTicket]
 * );
 */
function usePublicTransportTicket() {
    const publicTransportTicketContext = usePublicTransportTicketContext();

    return [
        publicTransportTicketContext?.ticketBarcode,
        publicTransportTicketContext?.ticketOwner,
        publicTransportTicketContext?.ticketValidFrom,
        publicTransportTicketContext?.ticketValidTo,
        publicTransportTicketContext?.refreshTicket
    ];
}

export {
    usePublicTransportTicketContext as default,
    PublicTransportTicketContextProvider,
    usePublicTransportTicketContext,
    usePublicTransportTicket,
}
