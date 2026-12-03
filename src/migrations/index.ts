import * as migration_20261203_102624_baseline from './20261203_102624_baseline';
import * as migration_20261203_102951_blob_storage_columns from './20261203_102951_blob_storage_columns';

export const migrations = [
  {
    up: migration_20261203_102624_baseline.up,
    down: migration_20261203_102624_baseline.down,
    name: '20261203_102624_baseline',
  },
  {
    up: migration_20261203_102951_blob_storage_columns.up,
    down: migration_20261203_102951_blob_storage_columns.down,
    name: '20261203_102951_blob_storage_columns'
  },
];
