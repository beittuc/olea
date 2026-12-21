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

import {
    useState,
    useEffect,
    useMemo,
    useCallback,
} from 'react';
import {
    AppState,
    SafeAreaView,
    View,
    ScrollView,
    StyleSheet,
    Alert,
    RefreshControl,
    Image,
    Linking,
    useWindowDimensions,
} from 'react-native';

import { useTheme, Text, Button, Chip, Card, ProgressBar, Surface, Avatar, ActivityIndicator } from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { useNetInfo } from '@react-native-community/netinfo';
import { useTranslation } from 'react-i18next';

import { DateTime } from 'luxon';

import AppbarComponent from '../../components/AppBar';
import IconsOpenasist from '../../libraries/icons-openasist';
import { useUser } from '../../context/context-user';
import { usePublicTransportTicket } from '../../context/context-public-transport-ticket';

import useTicketValidity, { TicketStatus } from './useTicketValidity';
import componentStyles, { getStatusBadgeColors, getProgressBarColors } from './styles';

/**
 * Datumsformat für Beginn und Ende der Gültigkeit, z. B. „01.10.2026, 00:00“.
 */
const validityDateFormat = 'dd.MM.yyyy, HH:mm';

/**
 * Zuordnung der Gültigkeitszustände zu Status-Badge-Stufe, Icon-Slug und Übersetzungs-Key.
 */
const statusPresentation = {
    [TicketStatus.valid]: { badge: 'success', icon: 'check', label: 'publictransportticket:status.valid' },
    [TicketStatus.notYetValid]: { badge: 'info', icon: 'time', label: 'publictransportticket:status.notYetValid' },
    [TicketStatus.expired]: { badge: 'error', icon: 'close', label: 'publictransportticket:status.expired' },
};

/**
 * Zeigt den Gültigkeitszustand des Tickets als nicht klickbaren Chip an.
 *
 * @param {object} props
 * @param {TicketStatus} props.status Gültigkeitszustand des Tickets; bei `unknown` wird nichts angezeigt
 * @param {object} props.styles Styles der Ansicht
 * @returns {JSX.Element|null}
 */
function StatusPill({ status, styles }) {
    const { colors } = useTheme();
    const { t } = useTranslation();

    const presentation = statusPresentation[status];
    if (!presentation) {
        return null;
    }

    const badgeColors = getStatusBadgeColors(colors)[presentation.badge];

    return (
        <Chip
            icon={({ size }) => <IconsOpenasist icon={presentation.icon} size={size} color={badgeColors.text} />}
            style={{ backgroundColor: badgeColors.background }}
            textStyle={[styles.statusChipText, { color: badgeColors.text }]}
        >
            {t(presentation.label)}
        </Chip>
    );
}

/**
 * Zeigt den Anteil der verstrichenen Gültigkeit als Fortschrittsbalken mit Text daneben an,
 * z. B. „noch 119 Tage“ oder „seit 63 Tagen abgelaufen“.
 *
 * @param {object} props
 * @param {import('./useTicketValidity').TicketValidity} props.validity Gültigkeit des Tickets
 * @param {object} props.styles Styles der Ansicht
 * @returns {JSX.Element|null}
 */
function ValidityProgress({ validity, styles }) {
    const { colors } = useTheme();
    const { t } = useTranslation();

    const { status, progress, days } = validity;

    let progressText;
    let accessibilityLabel;
    switch (status) {
        case TicketStatus.valid:
            progressText = t('publictransportticket:daysLeft', { count: days });
            accessibilityLabel = t('accessibility:publictransportticket.progressElapsed', { percent: Math.round(progress * 100) });
            break;
        case TicketStatus.notYetValid:
            progressText = t('publictransportticket:startsInDays', { count: days });
            accessibilityLabel = t('accessibility:publictransportticket.progressNotStarted', { count: days });
            break;
        case TicketStatus.expired:
            progressText = t('publictransportticket:expiredSinceDays', { count: days });
            accessibilityLabel = t('accessibility:publictransportticket.progressExpired');
            break;
        default:
            return null;
    }

    return (
        <View style={styles.progressRow}>
            <View
                style={styles.progressBarContainer}
                accessible={true}
                accessibilityRole='progressbar'
                accessibilityLabel={accessibilityLabel}
            >
                <ProgressBar
                    progress={progress}
                    color={getProgressBarColors(colors).fill}
                    style={styles.progressBar}
                />
            </View>
            <Text style={styles.progressText}>
                {progressText}
            </Text>
        </View>
    );
}

/**
 * Live-Leiste mit sekündlich aktualisierter Uhrzeit und Datum.
 * Sie macht für Kontrollierende sichtbar, dass das Ticket live in der App angezeigt wird und kein Screenshot ist.
 * Die Leiste hat einen eigenen Timer, damit nicht die gesamte Ansicht jede Sekunde neu gerendert wird.
 * Uhrzeit und Datum werden immer deutsch formatiert, weil das Deutschlandticket nur in Deutschland gültig ist.
 *
 * @param {object} props
 * @param {object} props.styles Styles der Ansicht
 * @returns {JSX.Element}
 */
function LiveBand({ styles }) {
    const { t } = useTranslation();
    const [now, setNow] = useState(() => DateTime.now());

    useEffect(
        () => {
            const interval = setInterval(() => setNow(DateTime.now()), 1000);
            return () => clearInterval(interval);
        },
        []
    );

    const time = now.setLocale('de').toFormat('HH:mm:ss');
    const date = now.setLocale('de').toFormat('ccc, dd.MM.yyyy');

    return (
        <Surface
            style={styles.liveBand}
            accessible={true}
            accessibilityLabel={t('accessibility:publictransportticket.liveTime', { time, date })}
        >
            <View style={styles.liveIndicator}>
                <View style={styles.liveDot} />
                <Text style={styles.liveLabel}>
                    {t('publictransportticket:live')}
                </Text>
            </View>
            <Text style={styles.liveTime}>
                {time}
            </Text>
            <Text style={styles.liveDate}>
                {date}
            </Text>
        </Surface>
    );
}

/**
 * Hinweis unter der App-Bar, dass keine Internetverbindung besteht und das Ticket aus dem Speicher angezeigt wird.
 *
 * @param {object} props
 * @param {boolean} props.ticketValid Ist das Ticket aktuell gültig? Dann wird zusätzlich darauf hingewiesen,
 *   dass das gespeicherte Ticket weiterhin gültig ist.
 * @param {object} props.styles Styles der Ansicht
 * @returns {JSX.Element}
 */
function OfflineBanner({ ticketValid, styles }) {
    const { colors } = useTheme();
    const { t } = useTranslation();

    return (
        <Surface
            style={styles.offlineBanner}
            accessibilityRole='alert'
            accessibilityLiveRegion='polite'
        >
            <IconsOpenasist icon='offline' size={22} color={colors.messages?.warningText} />
            <Text style={styles.offlineBannerText}>
                <Text style={styles.offlineBannerTitle}>
                    {t('publictransportticket:offline.title')}
                </Text>
                {' – '}
                {
                    ticketValid
                        ? t('publictransportticket:offline.text')
                        : t('publictransportticket:offline.textNotValid')
                }
            </Text>
        </Surface>
    );
}

/**
 * Zentrierter Leerzustand mit Icon im Kreis, Titel, Text und optionalem weiteren Inhalt (z. B. Buttons).
 * Wird angezeigt, wenn der Nutzer nicht angemeldet ist oder kein Ticket vorhanden ist.
 *
 * @param {object} props
 * @param {string} props.icon Icon-Slug für `IconsOpenasist`
 * @param {string} props.title Überschrift
 * @param {string} props.text Erklärender Text
 * @param {React.ReactNode} [props.children] Weiterer Inhalt unter dem Text, z. B. Buttons oder Links
 * @param {object} props.styles Styles der Ansicht
 * @returns {JSX.Element}
 */
function EmptyState({ icon, title, text, children, styles }) {
    const { colors } = useTheme();

    return (
        <View style={styles.emptyState}>
            <Avatar.Icon
                size={112}
                icon={({ size }) => <IconsOpenasist icon={icon} size={size} color={colors.messages?.iconDefault} />}
                color={colors.messages?.iconDefault}
                style={styles.emptyStateIcon}
            />
            <Text style={styles.emptyStateTitle} accessibilityRole='header'>
                {title}
            </Text>
            <Text style={styles.emptyStateText}>
                {text}
            </Text>
            {children}
        </View>
    );
}

/**
 * Link zur Hilfeseite des Deutschlandtickets. Wird nur angezeigt, wenn eine URL gesetzt ist.
 *
 * @param {object} props
 * @param {string} [props.helpUrl] URL der Hilfeseite aus `appSettings.modules.publicTransportTicket.helpUrl`
 * @param {object} props.styles Styles der Ansicht
 * @returns {JSX.Element|null}
 */
function HelpLink({ helpUrl, styles }) {
    const { colors } = useTheme();
    const { t } = useTranslation();

    if (!helpUrl) {
        return null;
    }

    return (
        <Button
            mode='text'
            textColor={colors.textAccent}
            labelStyle={styles.helpLinkLabel}
            accessibilityRole='link'
            onPress={() => Linking.openURL(helpUrl)}
        >
            {t('publictransportticket:help')}
        </Button>
    );
}

/**
 * Hinweis, dass die Ansicht durch Herunterziehen aktualisiert werden kann.
 *
 * @param {object} props
 * @param {object} props.styles Styles der Ansicht
 * @returns {JSX.Element}
 */
function PullToRefreshHint({ styles }) {
    const { colors } = useTheme();
    const { t } = useTranslation();

    return (
        <View style={styles.pullToRefreshHint}>
            <IconsOpenasist icon='down' size={16} color={colors.textLighter} />
            <Text style={styles.pullToRefreshHintText}>
                {t('publictransportticket:pullToRefresh')}
            </Text>
        </View>
    );
}

/**
 * Ansicht des Deutschlandtickets (ÖPNV-Ticket) des angemeldeten Nutzers.
 *
 * Zeigt Barcode, Live-Leiste, Inhaber:in und Gültigkeit des Tickets mit Status-Chip („Gültig“, „Noch nicht gültig“,
 * „Abgelaufen“) und Fortschrittsbalken an. Das Ticket wird beim Fokussieren der Ansicht, beim Zurückkehren
 * in die App und per Pull-to-Refresh neu geladen. Ohne Internetverbindung wird das gespeicherte Ticket mit einem
 * Offline-Hinweis angezeigt. Ist der Nutzer nicht angemeldet oder hat er kein Ticket, wird ein Leerzustand angezeigt.
 *
 * Genutzte Icon-Slugs (über `IconsOpenasist`, können von jeder App in `theme.icons` überschrieben werden):
 * `check`, `time`, `close`, `down`, `photo-id`, `offline`, `ticket`, `ticket-off`.
 *
 * Optionale Einstellungen in `theme.appSettings.modules.publicTransportTicket`:
 *  - `helpUrl` {string}: URL einer Hilfeseite zum Deutschlandticket. Ohne Wert wird kein Hilfe-Link angezeigt.
 *  - `contact` {string}: Ansprechstelle bei Fragen zum Ticket (z. B. E-Mail-Adresse), wird angezeigt, wenn kein
 *    Ticket vorhanden ist. Ohne Wert wird kein Kontakt angezeigt.
 *
 * Die Ansicht erhält keine Props; alle Daten kommen aus dem User- und dem Ticket-Kontext.
 *
 * @returns {JSX.Element}
 */
export default function PublicTransportTicketView() {
    const componentName = PublicTransportTicketView.name;
    const { width: windowWidth } = useWindowDimensions();
    // Get theme from theme context
    const theme = useTheme();
    const { themeStyles, colors, paddings } = theme;
    // Get translation function from translation hook
    const { t } = useTranslation();

    // Optionale Einstellungen des Moduls: Hilfe-Link und Ansprechstelle bei Fragen zum Ticket.
    const publicTransportTicketSettings = theme?.appSettings?.modules?.publicTransportTicket;
    const helpUrl = publicTransportTicketSettings?.helpUrl;
    const contact = publicTransportTicketSettings?.contact;

    const [user, login] = useUser();
    const [ticketBarcode, ticketOwner, ticketValidFrom, ticketValidTo, refreshTicket] = usePublicTransportTicket();
    const validity = useTicketValidity(ticketValidFrom, ticketValidTo);
    // isConnected ist null, solange der Verbindungsstatus noch unbekannt ist. Dann wird kein Offline-Hinweis gezeigt.
    const { isConnected } = useNetInfo();
    const isOffline = isConnected === false;
    // Gültikeitsangaben in Strings umwandeln.
    // Es wird immer in deutsche Datumangaben umgewandelt, weil das Deutschlandticket nur in Deutschland gültig ist.
    const formattedTicketValidFrom = ticketValidFrom?.isValid
        ? ticketValidFrom.setLocale('de').toFormat(validityDateFormat)
        : null;
    const formattedTicketValidTo = ticketValidTo?.isValid
        ? ticketValidTo.setLocale('de').toFormat(validityDateFormat)
        : null;

    // Der Barcode ist quadratisch und füllt die Breite der Ansicht abzüglich des Innenabstands aus.
    const barcodeSize = windowWidth - 2 * paddings.default;

    const [refreshingTicketScrollView, setRefreshingTicketScrollView] = useState(false);

    // Create styles object using useMemo to prevent unnecessary re-renders
    const styles = useMemo(
        () => StyleSheet.create(componentStyles(theme)),
        [theme]
    );

    const [isFetchingTicket, setIsFetchingTicket] = useState(false);

    /**
     * Lädt das Ticket neu. Fehler (z. B. ohne Internetverbindung) werden nur geloggt,
     * weil dann das gespeicherte Ticket weiter angezeigt wird.
     */
    const fetchTicket = useCallback(
        () => {
            if (!refreshTicket) {
                return Promise.resolve();
            }

            setIsFetchingTicket(true);
            return refreshTicket()
                .catch(error => console.debug(componentName, ':', 'can`t refresh ticket', ':', error))
                .finally(() => setIsFetchingTicket(false));
        },
        [refreshTicket, componentName]
    );

    useFocusEffect(
        useCallback(
            () => {
                console.log(componentName, ':', 'useFocusEffect', ':', 'update ticket');
                fetchTicket();
            },
            [fetchTicket, componentName]
        )
    );

    // Ticket neu laden, wenn die App wieder in den Vordergrund kommt.
    // Ab React Native 0.89 gibt es dafür den Hook useAppState, durch den dieser Effekt nach dem Upgrade
    // (aktuell ^0.88.0) ersetzt werden kann:
    // https://reactnative.dev/blog/2026/12/09/react-native-0.89#the-useappstate-hook
    useEffect(
        () => {
            const focusSubscription = AppState.addEventListener(
                'focus',
                () => {
                    console.log(componentName, ':', 'focus', ':', 'update ticket');
                    fetchTicket();
                }
            );

            return () => {
                focusSubscription.remove();
            };
        },
        [fetchTicket, componentName]
    );

    const onRefreshTicketScrollView = useCallback(
        () => {
            setRefreshingTicketScrollView(true);
            fetchTicket()
                .finally(() => setRefreshingTicketScrollView(false));
        },
        [setRefreshingTicketScrollView, fetchTicket]
    );

    const onLogin = useCallback(
        () =>
            login
                ? login()
                    .catch(
                        reason => {
                            console.debug(componentName, ':', 'login failed', ':', reason, '(', JSON.stringify({ type: reason.type, error: reason.error }, ')'))

                            let loginFailedInfoMessage = t('user:tryLoginAgain');
                            switch (reason.type) {
                                case 'dismiss': {
                                    loginFailedInfoMessage = [
                                        t('user:tryLoginAgain'),
                                    ].join('\n');
                                    break;
                                }
                                case 'error': {
                                    const error_code = reason.error.code

                                    loginFailedInfoMessage = [
                                        t('user:tryLoginAgain'),
                                        t(`user:error:${error_code}`),
                                        JSON.stringify({ error: reason.error }),
                                    ].join('\n');
                                    break;
                                }
                                default: {
                                    loginFailedInfoMessage = [
                                        t('user:tryLoginAgain'),
                                        `Errortype: ${reason.type}`,
                                        JSON.stringify(reason.error),
                                    ].join('\n');
                                }
                            }

                            Alert.alert(
                                t('user:loginFailed'),
                                loginFailedInfoMessage,
                            );
                        }
                    )
                : Alert.alert(
                    t('user:connectionError'),
                    t('user:connectionErrorTryLoginAgain'),
                ),
        [login, t, componentName]
    );

    return (
        // SafeAreaView is used to render content within the safe area boundaries of a device.
        <SafeAreaView style={themeStyles.appSafeAreaContainer}>
            {/* AppbarComponent is a custom component for the app's header bar. */}
            <AppbarComponent title={t('publictransportticket:title')} />

            {
                user && ticketBarcode && isOffline
                    ? <OfflineBanner ticketValid={validity.status === TicketStatus.valid} styles={styles} />
                    : null
            }

            {/* This View contains the main content of the screen. */}
            <View accessible={false} style={themeStyles.container}>
                {
                    user
                        ? <ScrollView
                            style={styles.scrollView}
                            contentContainerStyle={[styles.scrollViewContent, ticketBarcode ? null : styles.scrollViewContentCentered]}
                            refreshControl={
                                <RefreshControl
                                    refreshing={refreshingTicketScrollView}
                                    onRefresh={onRefreshTicketScrollView}
                                    tintColor={colors.loadingIndicator}
                                    colors={[colors.loadingIndicator]}
                                />
                            }
                        >
                            {
                                ticketBarcode
                                    ? <>
                                        <View style={styles.titleRow}>
                                            <Text style={styles.title} accessibilityRole='header'>
                                                {t('publictransportticket:ticketName')}
                                            </Text>
                                            <StatusPill status={validity.status} styles={styles} />
                                        </View>

                                        <Card style={[styles.barcodeCard, { width: barcodeSize, height: barcodeSize }]}>
                                            <Image
                                                style={styles.barcodeImage}
                                                source={{ uri: ticketBarcode }}
                                                // Barcode soll auf die passende Größe angepasst und zentriert werden.
                                                // Beim Anpassen wird das Seitenverhältnis beibehalten.
                                                resizeMode='contain'
                                                accessible={true}
                                                accessibilityLabel={t('accessibility:publictransportticket.barcode')}
                                            />
                                        </Card>

                                        <LiveBand styles={styles} />

                                        <View style={styles.details}>
                                            <View>
                                                <Text style={styles.label}>
                                                    {t('publictransportticket:holder')}
                                                </Text>
                                                <Text style={styles.holderName}>
                                                    {ticketOwner}
                                                </Text>
                                            </View>
                                            {
                                                formattedTicketValidFrom && formattedTicketValidTo
                                                    ? <View style={styles.datesRow}>
                                                        <View style={styles.dateColumn}>
                                                            <Text style={styles.label}>
                                                                {t('publictransportticket:validFrom')}
                                                            </Text>
                                                            <Text style={styles.dateValue}>
                                                                {formattedTicketValidFrom}
                                                            </Text>
                                                        </View>
                                                        <View style={styles.dateColumn}>
                                                            <Text style={styles.label}>
                                                                {t('publictransportticket:validTo')}
                                                            </Text>
                                                            <Text style={styles.dateValue}>
                                                                {formattedTicketValidTo}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                    : null
                                            }
                                            <ValidityProgress validity={validity} styles={styles} />
                                            <View style={styles.hintRow}>
                                                <IconsOpenasist icon='photo-id' size={20} color={colors.textLighter} />
                                                <Text style={styles.hintText}>
                                                    {t('publictransportticket:photoIdHint')}
                                                </Text>
                                            </View>
                                        </View>

                                        {
                                            // Ohne Internetverbindung kann das Ticket nicht aktualisiert werden.
                                            isOffline
                                                ? null
                                                : <PullToRefreshHint styles={styles} />
                                        }
                                    </>
                                    : isFetchingTicket
                                        ? <View style={styles.loadingContainer}>
                                            <ActivityIndicator color={colors.loadingIndicator} />
                                        </View>
                                        : <EmptyState
                                            icon='ticket-off'
                                            title={t('publictransportticket:noTicket.title')}
                                            text={t('publictransportticket:noTicket.text')}
                                            styles={styles}
                                        >
                                            <HelpLink helpUrl={helpUrl} styles={styles} />
                                            {
                                                contact
                                                    ? <Text style={styles.contactText}>
                                                        {t('publictransportticket:contact', { contact })}
                                                    </Text>
                                                    : null
                                            }
                                            {
                                                isOffline
                                                    ? null
                                                    : <PullToRefreshHint styles={styles} />
                                            }
                                        </EmptyState>
                            }
                        </ScrollView>
                        : <View style={styles.centeredContainer}>
                            <EmptyState
                                icon='ticket'
                                title={t('publictransportticket:login.title')}
                                text={t('publictransportticket:login.text')}
                                styles={styles}
                            >
                                <Button
                                    mode='contained'
                                    buttonColor={colors.buttonBackground}
                                    textColor={colors.buttonText}
                                    style={styles.loginButton}
                                    labelStyle={styles.loginButtonLabel}
                                    onPress={onLogin}
                                >
                                    {t('publictransportticket:login.button')}
                                </Button>
                                <HelpLink helpUrl={helpUrl} styles={styles} />
                            </EmptyState>
                        </View>
                }
            </View>
        </SafeAreaView>
    );
}
