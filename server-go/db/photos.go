package db

import (
	"context"
	"database/sql"

	"github.com/Suggus1899/Visitors/server-go/internal/security"
)

// EncryptPhotos encrypts photos stored before photo encryption existed. Each row is
// independent and already-encrypted values are skipped, so an interrupted run can resume.
func EncryptPhotos(ctx context.Context, database *sql.DB, key []byte) error {
	last := int64(0)
	for {
		var id int64
		var face, document []byte
		err := database.QueryRowContext(ctx, `SELECT id,photo_data,id_photo_data FROM "Visitors" WHERE id>$1 AND (photo_data IS NOT NULL OR id_photo_data IS NOT NULL) ORDER BY id LIMIT 1`, last).Scan(&id, &face, &document)
		if err == sql.ErrNoRows {
			return nil
		}
		if err != nil {
			return err
		}
		last = id
		if (len(face) == 0 || security.EncryptedBytes(face)) && (len(document) == 0 || security.EncryptedBytes(document)) {
			continue
		}
		if face, err = security.EncryptBytes(key, face); err != nil {
			return err
		}
		if document, err = security.EncryptBytes(key, document); err != nil {
			return err
		}
		if _, err = database.ExecContext(ctx, `UPDATE "Visitors" SET photo_data=$2,id_photo_data=$3 WHERE id=$1`, id, face, document); err != nil {
			return err
		}
	}
}
