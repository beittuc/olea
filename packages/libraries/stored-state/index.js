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

import { useState, useReducer, useEffect, useCallback } from 'react'

import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'

export const secureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }

// Keychain ist bei gesperrtem Gerät nicht lesbar (Start im Hintergrund per Push).
export function getSecureItem (key) {
  try {
    return SecureStore.getItem(key)
  } catch (error) {
    console.warn('getSecureItem: can`t read secure state', key, ':', error)
    return null
  }
}

/**
 * Erstellt einen State, der über async-storage persistiert wird und eine Update- bzw. Reset-Funktion.
 * Dieser Hook kann wie der useState-Hook von React benutzt werden.
 * Der Inhalt wird nicht verschlüsselt abgelegt.
 * Falls eine Verschlüsselung gewünscht wird, ist {@link useSecureStoredState} zu nutzen.
 * @param {string} key Schlüssel, unter welcher der Wert des States persistiert wird.
 * @param {any | (() => any)} initialState Initialer Wert des States
 * @return {[]} Array, welches den Wert des States, eine Update-Funktion und eine Reset-Funktion beinhaltet
 */
export function asyncStoredState (key, initialState) {
  const [value, setValue] = useState(initialState)

  const clearValue = useCallback(
    () => {
      AsyncStorage.removeItem(key)
        .then(() => setValue(initialState))
    },
    [setValue, AsyncStorage.removeItem]
  )

  useEffect(
    () => {
      AsyncStorage.getItem(key)
        .then(JSON.parse)
        .then(setValue)
    },
    []
  )

  useEffect(
    () => {
      AsyncStorage.setItem(key, JSON.stringify(value))
    },
    [value]
  )

  return [value, setValue, clearValue]
}

/**
 * Dieser Hook stellt einen State zur Verfügung, welcher automatisch in dem lokalen Speicher persistiert wird.
 * Der State kann als sinsitiv makiert werden, wodurch der enthaltende Wert nicht in Logausgeben geschrieben wird.
 * Standartmäßig sind die SecureStoredStates nicht sensitiv markiert.
 *
 * Der Wert wird per `JSON.stringify` im SecureStore abgelegt und beim Laden per `JSON.parse` wiederhergestellt.
 * Werte, die sich nicht verlustfrei als JSON darstellen lassen (z. B. Luxon-`DateTime`), liegen nach einem
 * App-Neustart daher in ihrer JSON-Form (z. B. als ISO-String) vor.
 *
 * TODO: Langfristig soll der Hook zwei optionale Funktionen als Parameter erhalten:
 *   - `serialize`: wandelt den Statewert in den String um, der im SecureStore abgelegt wird.
 *   - `deserialize`: wandelt den im SecureStore abgelegten String wieder in den Statewert um.
 * Standardmäßig bleiben das `JSON.stringify` und `JSON.parse`. Damit kann der Aufrufer die Normalisierung
 * vom State zum SecureStore-String und vom SecureStore-String zum State selbst festlegen
 * (z. B. Luxon-`DateTime` <-> ISO-String), statt den Wert nach dem Laden selbst umwandeln zu müssen
 * (siehe context-public-transport-ticket).
 *
 * @param {string} key Schlüssel, unter welchem der Wert des States im SecureStore geladen und gespeichert wird.
 * @param {*} [initialState=null] Wert, der zurückgegeben wird, solange im SecureStore noch kein Wert abgelegt ist.
 * @param {boolean} [sensitiv=false] Ist der gespeicherte Wert sensibel? Wenn ja, wird er nicht in Logausgaben geschrieben.
 * @returns {[*, (newState: *) => void, () => void]}
 *   Array mit dem aktuellen Wert des States, einer Funktion zum Setzen (und Speichern) eines neuen Wertes
 *   und einer Funktion zum Löschen des gespeicherten Wertes.
 * @example
 * const [token, setToken, deleteToken] = useSecureStoredState('user.token', null, true);
 *
 * setToken('abc');   // speichert 'abc' verschlüsselt und aktualisiert den State
 * deleteToken();     // entfernt den Wert, token ist danach wieder null
 */
export function useSecureStoredState (key, initialState = null, sensitiv = false) {
  const hookName = useSecureStoredState.name

  const [state, setState] = useState(
    () => {
      const stringValue = getSecureItem(key)
      if (stringValue) {
        return JSON.parse(stringValue)
      } else {
        return undefined
      }
    }
  )

  const setSecureStoredState = useCallback(
    value => {
      SecureStore
        .setItemAsync(key, JSON.stringify(value), secureStoreOptions)
        .then(() => setState(value))
        .catch(reason => console.error(hookName, ': can`t store secure state: ', reason, 'key:', key, 'value:', sensitiv ? '***sensitiv value***' : value))
    },
    [key, setState, SecureStore]
  )

  function deleteSecureStoredState () {
    SecureStore
      .deleteItemAsync(key)
      .then(() => setState(undefined))
      .then(() => console.debug(hookName, ':', 'remove secure state', key))
      .catch((reason) => console.debug(hookName, ':', 'can`t remove secure state', key, ':', reason))
  }

  return [
    state !== undefined
      ? state
      : initialState,
    setSecureStoredState,
    deleteSecureStoredState
  ]
}

/**
 * Dieser Hook stellt einen State zur Verfügung, welcher automatisch in dem lokalen Speicher persistiert wird.
 * Der State kann als sinsitiv makiert werden, wodurch der enthaltende Wert nicht in Logausgeben geschrieben wird.
 * Standartmäßig sind die SecureStoredStates nicht sensitiv markiert.
 *
 * @param {string} key Schlüssel unter welchem der Wert des State geladen und gespeichert wird.
 * @param {(prevState: any) => any} reducer The reducer function that specifies how the state gets updated. It must be pure, should take the state and action as arguments, and should return the next state. State and action can be of any types.
 * @param {*} initialState Initialer Wert des States.
 * @param {boolean} [sensitiv=true] Ist der gespeicherte Wert nicht in den Logs auszugeben?
 * @returns {[state, (newState) => void]}
 */
export function useSecureStoredReducer (key, reducer, initialState = null, sensitiv = false) {
  const hookName = useSecureStoredReducer.name

  const [state, dispatch] = useReducer(
    reducer,
    undefined,
    () => {
      const stringValue = getSecureItem(key)
      if (stringValue) {
        return JSON.parse(stringValue)
      } else {
        return undefined
      }
    }
  )

  useEffect(
    () => {
      if (state !== undefined) {
        SecureStore
          .setItemAsync(key, JSON.stringify(state), secureStoreOptions)
          .catch(reason => console.error(hookName, ': can`t store secure state: ', reason, 'key:', key, 'value:', sensitiv ? '***sensitiv value***' : state))
      }
    },
    [state]
  )

  return [
    state !== undefined
      ? state
      : initialState,
    dispatch
  ]
}
