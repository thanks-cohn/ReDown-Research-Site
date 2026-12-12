import { byId, prepare, search } from './search.js?v=photo-v2';
let items = [];
self.onmessage = ({ data }) => {
  if (data.items) items = data.items.sort(byId).map(prepare);
  if (data.request) {
    const { key, query, category, filter } = data.request;
    self.postMessage({ key, ids: search(items, query, category, filter).map(item => item.id) });
  }
};
