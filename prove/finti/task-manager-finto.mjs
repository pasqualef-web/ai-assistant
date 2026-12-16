// Un task manager INVENTATO per le prove: come la persona lo scrive in «taskManager.connettore» della configurazione,
// e come lo vede il programma (`taskManagerDi`). Nome e dominio sono finti (.example): nessuna richiesta esce.

import { connettoreDaConfig, taskManagerDi } from '../../lib/collega/taskmanager.mjs';

/** Il blocco «taskManager.connettore» di una configurazione. */
export const CONNETTORE_TASK = Object.freeze({ nome: 'Acme Tasks', server: 'acme-tasks', indirizzo: 'https://tasks.acme.example/api/mcp' });

/** Il blocco come lo lascia lib/config.mjs dopo il controllo (`config.taskManager.connettore`): per le configurazioni scritte a mano. */
export const CONNETTORE_TASK_LETTO = connettoreDaConfig(CONNETTORE_TASK);

/** Lo stesso task manager, come lo usa il programma (nome, prodotto, server, host, indirizzo, strumenti). */
export const TASK_MANAGER_FINTO = taskManagerDi({ taskManager: { connettore: CONNETTORE_TASK_LETTO } });
