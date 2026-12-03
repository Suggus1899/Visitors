package db

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/Suggus1899/Visitors/server-go/internal/config"
	"github.com/Suggus1899/Visitors/server-go/internal/security"
)

func TestEncryptPhotosMigrationIntegration(t *testing.T) {
	if os.Getenv("LOGMASTER_DB_TEST") != "true" {
		t.Skip("requires explicit isolated database test")
	}
	c, err := config.Load()
	if err != nil {
		t.Fatal(err)
	}
	if !c.LocalTest() || c.Database != "logmaster_go_test" {
		t.Fatal("test requires logmaster_go_test on 127.0.0.1:55432")
	}
	database, err := Open(c)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { database.Close() })
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()

	face := []byte("\x89PNG\r\n\x1a\nlegacy face")
	document := []byte("\xff\xd8\xfflegacy document")
	var id int64
	if err = database.QueryRowContext(ctx, `INSERT INTO "Visitors"(cedula,first_name,last_name,company,photo_data,id_photo_data,"createdAt","updatedAt") VALUES($1,'Ficticio','Ficticio','Ficticio',$2,$3,now(),now()) RETURNING id`, fmt.Sprintf("photo-migration-%d", time.Now().UnixNano()), face, document).Scan(&id); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { database.Exec(`DELETE FROM "Visitors" WHERE id=$1`, id) })

	for run := 0; run < 2; run++ {
		if err = EncryptPhotos(ctx, database, c.EncryptionKey); err != nil {
			t.Fatal(err)
		}
	}
	var storedFace, storedDocument []byte
	if err = database.QueryRowContext(ctx, `SELECT photo_data,id_photo_data FROM "Visitors" WHERE id=$1`, id).Scan(&storedFace, &storedDocument); err != nil {
		t.Fatal(err)
	}
	for _, pair := range [][2][]byte{{storedFace, face}, {storedDocument, document}} {
		if !security.EncryptedBytes(pair[0]) {
			t.Fatal("legacy photo left in clear")
		}
		plain, err := security.DecryptBytes(c.EncryptionKey, pair[0])
		if err != nil || !bytes.Equal(plain, pair[1]) {
			t.Fatal("migrated photo does not decrypt to the original (or was encrypted twice)", err)
		}
	}
}
