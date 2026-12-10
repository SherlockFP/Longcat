// R24: notice director logic. reset() must leave zero notices: the queue is cleared BEFORE the visible one is hidden.
import assert from 'node:assert/strict';
import * as N from '../src/ui/notice.js';

const log = [];
const msg = (name, extra = {}) => ({ show: () => log.push('show ' + name), hide: () => log.push('hide ' + name), drop: () => log.push('drop ' + name), ...extra });

N.post(N.PRI.tut, msg('lesson'));                        // persistent lesson, visible
N.post(N.PRI.order, msg('order', { ttl: 5000, ms: 3000 })); // queued order
N.reset();
assert.deepEqual(log, ['show lesson', 'drop order', 'hide lesson'], 'reset: queued order dropped, never shown');

log.length = 0;
N.post(N.PRI.order, msg('o2', { ms: 3000 }));            // finale: a timed order is visible, a flavour toast waits
N.post(N.PRI.flav, msg('flav', { ttl: 5000 }));
N.reset();
assert.deepEqual(log, ['show o2', 'drop flav', 'hide o2'], 'reset: nothing promoted');

log.length = 0;
N.post(N.PRI.crit, msg('c'));                            // the director still works after a reset
assert.deepEqual(log, ['show c']);
N.reset();
console.log('check-notice ok');
