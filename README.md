# ku.js

**Zero-Config Local-First Micro-Framework** — Reactive HTML bindings paired with automatic IndexedDB persistence, offline detection, and background sync in a single lightweight script.

## Why ku.js?
- **Zero Build Step:** Drop a single `<script>` tag into plain HTML, PHP, or Laravel Blade. No Node, Webpack, or Vite required.
- **Local-First by Default:** State changes automatically persist asynchronously to browser `IndexedDB`.
- **Offline-Ready & Syncable:** Built-in `ku-online` / `ku-offline` directives and `ku.sync()` automatically queue changes offline and push them to your backend API upon reconnection.

## Quick Start

```html
<!DOCTYPE html>
<html>
<head>
  <script src="https://kujs.com/assets/js/ku.js"></script>
</head>
<body>
  <div ku-app="todoApp">
    <span ku-online>Online</span>
    <span ku-offline>Offline</span>

    <input ku-bind="draft" ku-enter="add()" placeholder="Add task..." />
    <button ku-click="add()">Save</button>

    <ul>
      <li ku-for="task in tasks">
        <span ku-item-text="title"></span>
        <button ku-remove>Remove</button>
      </li>
    </ul>
  </div>

  <script>
    ku.create('todoApp', {
      data: { draft: '', tasks: [] },
      sync: {
        auto: true,
        endpoint: '/api/tasks/sync'
      },
      methods: {
        add() {
          if (!this.draft.trim()) return;
          this.tasks.push({ title: this.draft.trim() });
          this.draft = '';
        }
      }
    });
  </script>
</body>
</html>

```

## HTML Attributes Reference

| Attribute | Description |
| :--- | :--- |
| `ku-app="name"` | Defines the root app scope and its `IndexedDB` store key. |
| `ku-bind="key"` | Two-way reactive binding for form inputs. |
| `ku-text="key"` | Outputs reactive state values or `computed` properties. |
| `ku-click="fn()"` | Calls a method on click and saves state to `IndexedDB`. |
| `ku-enter="fn()"` | Calls a method when pressing `Enter` in an input field. |
| `ku-for="item in list"` | Iterates over an array in state. |
| `ku-item-text="prop"` | Renders an item's property inside a `ku-for` loop. |
| `ku-remove` | Removes the current item and recalculates `computed` values. |
| `ku-online` | Shows element only when `navigator.onLine` is `true`. |
| `ku-offline` | Shows element only when the device is offline. |
| `ku-sync-status` | Displays live storage and network sync status text. |

## Computed Properties & Lifecycle Hooks (v0.4)

Derived values inside `computed` automatically recalculate whenever state changes or items are deleted via `ku-remove`:

```javascript
ku.create('cartApp', {
  data: {
    items: [{ price: 10 }, { price: 15 }]
  },
  computed: {
    total() {
      return this.items.reduce((sum, item) => sum + item.price, 0);
    }
  },
  onChange() {
    console.log('Data persisted to IndexedDB');
  }
});

```

## Two-Way Sync, Conflict Resolution & Laravel Adapter (v0.5)

`ku.js` automatically detects `<meta name="csrf-token">` when `driver: 'laravel'` is enabled and supports three built-in conflict strategies (`client-wins`, `server-wins`, `merge`):

```javascript
ku.create('posApp', {
  data: { items: [] },
  sync: {
    auto: true,
    driver: 'laravel',
    conflict: 'client-wins',
    endpoint: '/ku/sync',
    onConflict(localData, serverData) {
      return { ...serverData, ...localData };
    }
  }
});
```

## License

Released under the [MIT License](LICENSE)
