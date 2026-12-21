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

/**
 * Hintergrundfarbe der Barcode-Karte.
 * Bewusst nicht aus dem Theme: Der Barcode muss auch im Dark Mode auf weißem Grund liegen,
 * damit er von Kontrollgeräten gelesen werden kann.
 */
export const barcodeBackgroundColor = '#ffffff';

/**
 * Liefert die Farben der Status-Badges aus dem Theme.
 *
 * Nutzt die allgemeine Token-Gruppe `colors.statusBadge` (Stufen `success`, `info`, `warning`, `error`
 * mit jeweils `background` und `text`). Apps, die diese Gruppe nicht definieren,
 * erhalten Fallbacks aus `colors.messages`.
 *
 * @param {object} colors Farben des Themes (`theme.colors`)
 * @returns {{success: {background: string, text: string}, info: {background: string, text: string}, warning: {background: string, text: string}, error: {background: string, text: string}}}
 *   Hintergrund- und Textfarbe je Stufe
 */
export function getStatusBadgeColors(colors) {
    const { statusBadge, messages } = colors;

    return {
        success: statusBadge?.success ?? { background: messages?.successBackground, text: messages?.noticeText },
        info: statusBadge?.info ?? { background: messages?.noticeBackground, text: messages?.noticeText },
        warning: statusBadge?.warning ?? { background: messages?.warningBackground, text: messages?.warningText },
        error: statusBadge?.error ?? { background: messages?.errorBackground, text: messages?.errorText },
    };
}

/**
 * Liefert die Farben für Fortschrittsbalken aus dem Theme.
 *
 * Nutzt die allgemeine Token-Gruppe `colors.progressBar` (`fill`, `track`).
 * Apps, die diese Gruppe nicht definieren, erhalten `colors.textAccent` bzw. `colors.listSeperator`.
 *
 * @param {object} colors Farben des Themes (`theme.colors`)
 * @returns {{fill: string, track: string}} Farbe des Fortschritts und der Spur
 */
export function getProgressBarColors(colors) {
    return {
        fill: colors.progressBar?.fill ?? colors.textAccent,
        track: colors.progressBar?.track ?? colors.listSeperator,
    };
}

/**
 * Erstellt die Styles der Deutschlandticket-Ansicht.
 * Alle Abstände, Schriften und Farben stammen aus dem Theme der App, damit Hell/Dunkel,
 * hoher Kontrast und große Schrift automatisch berücksichtigt werden.
 *
 * @param {object} theme Theme der App (react-native-paper), wie es `getTheme()` der App liefert
 * @returns {object} Style-Definitionen für `StyleSheet.create`
 */
export default function (theme) {
    const { colors, fonts, fontSizes, lineHeights, paddings } = theme;
    const progressBarColors = getProgressBarColors(colors);

    return {
        scrollView: {
            flex: 1,
        },
        scrollViewContent: {
            padding: paddings.default,
            gap: paddings.small,
        },
        offlineBanner: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: paddings.small,
            paddingHorizontal: paddings.default,
            paddingVertical: paddings.small,
            backgroundColor: colors.messages?.warningBackground,
        },
        offlineBannerText: {
            ...fonts.regular,
            flexShrink: 1,
            fontSize: fontSizes.m,
            lineHeight: lineHeights.m,
            color: colors.messages?.warningText,
        },
        offlineBannerTitle: {
            ...fonts.medium,
            color: colors.messages?.warningText,
        },
        centeredContainer: {
            flex: 1,
            justifyContent: 'center',
            padding: paddings.default,
        },
        scrollViewContentCentered: {
            flexGrow: 1,
            justifyContent: 'center',
        },
        loadingContainer: {
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
        },
        emptyState: {
            alignItems: 'center',
            gap: paddings.small,
            paddingHorizontal: paddings.small,
        },
        emptyStateIcon: {
            backgroundColor: colors.messages?.iconDefaultBackground,
        },
        emptyStateTitle: {
            ...fonts.medium,
            marginTop: paddings.small,
            fontSize: fontSizes.xxl,
            lineHeight: lineHeights.xxl,
            textAlign: 'center',
            color: colors.textAccent,
        },
        emptyStateText: {
            ...fonts.regular,
            fontSize: fontSizes.l,
            lineHeight: lineHeights.l,
            textAlign: 'center',
            color: colors.text,
        },
        loginButton: {
            alignSelf: 'stretch',
            marginTop: paddings.small,
        },
        loginButtonLabel: {
            ...fonts.medium,
            fontSize: fontSizes.l,
        },
        helpLinkLabel: {
            ...fonts.medium,
            fontSize: fontSizes.subtitle,
        },
        contactText: {
            ...fonts.regular,
            fontSize: fontSizes.itemText,
            lineHeight: lineHeights.xs,
            textAlign: 'center',
            color: colors.textLighter,
        },
        titleRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: paddings.small,
        },
        title: {
            ...fonts.medium,
            flexShrink: 1,
            fontSize: fontSizes.xxl,
            lineHeight: lineHeights.xxl,
            color: colors.textAccent,
        },
        statusChipText: {
            ...fonts.medium,
            fontSize: fontSizes.itemText,
        },
        barcodeCard: {
            alignSelf: 'center',
            backgroundColor: barcodeBackgroundColor,
            padding: paddings.small,
        },
        barcodeImage: {
            width: '100%',
            height: '100%',
        },
        liveBand: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: paddings.small,
            minHeight: 40,
            paddingHorizontal: paddings.small,
            paddingVertical: paddings.xsmall,
            borderRadius: theme.roundness,
            // Gleiche Farbe wie die App-Bar; folgt damit auch der vom Nutzer gewählten Akzentfarbe.
            backgroundColor: colors.appbarBackground,
        },
        liveIndicator: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: paddings.xsmall,
        },
        liveDot: {
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: colors.appbarIconColor ?? colors.appbarText,
        },
        liveLabel: {
            ...fonts.bold,
            fontSize: fontSizes.s,
            letterSpacing: 1,
            color: colors.appbarText,
        },
        liveTime: {
            ...fonts.medium,
            fontSize: fontSizes.xl,
            lineHeight: lineHeights.xl,
            fontVariant: ['tabular-nums'],
            color: colors.appbarText,
        },
        liveDate: {
            ...fonts.regular,
            fontSize: fontSizes.itemText,
            color: colors.appbarText,
        },
        details: {
            gap: paddings.xsmall,
        },
        label: {
            ...fonts.regular,
            fontSize: fontSizes.itemText,
            lineHeight: lineHeights.xs,
            color: colors.textLighter,
        },
        holderName: {
            ...fonts.medium,
            fontSize: fontSizes.xl,
            lineHeight: lineHeights.xl,
            color: colors.text,
        },
        datesRow: {
            flexDirection: 'row',
            gap: paddings.small,
        },
        dateColumn: {
            flex: 1,
        },
        dateValue: {
            ...fonts.regular,
            fontSize: fontSizes.subtitle,
            lineHeight: lineHeights.m,
            color: colors.text,
        },
        progressRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: paddings.small,
        },
        progressBarContainer: {
            flex: 1,
        },
        progressBar: {
            height: 4,
            borderRadius: 2,
            backgroundColor: progressBarColors.track,
        },
        progressText: {
            ...fonts.regular,
            fontSize: fontSizes.itemText,
            lineHeight: lineHeights.xs,
            color: colors.textLighter,
        },
        hintRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: paddings.small,
        },
        hintText: {
            ...fonts.regular,
            flexShrink: 1,
            fontSize: fontSizes.itemText,
            lineHeight: lineHeights.xs,
            color: colors.textLighter,
        },
        pullToRefreshHint: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: paddings.xsmall,
            marginTop: paddings.small,
        },
        pullToRefreshHintText: {
            ...fonts.regular,
            fontSize: fontSizes.s,
            lineHeight: lineHeights.xs,
            color: colors.textLighter,
        },
    };
}
