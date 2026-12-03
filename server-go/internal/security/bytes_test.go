package security

import (
	"bytes"
	"testing"
)

func TestEncryptBytesRoundTripAndLegacyPassthrough(t *testing.T) {
	key := []byte("12345678901234567890123456789012")
	photo := []byte("\x89PNG\r\n\x1a\nfictitious image")
	sealed, e := EncryptBytes(key, photo)
	if e != nil || !EncryptedBytes(sealed) || bytes.Contains(sealed, photo) {
		t.Fatal("photo stored in clear", e)
	}
	if again, _ := EncryptBytes(key, sealed); !bytes.Equal(again, sealed) {
		t.Fatal("encrypted photo encrypted twice")
	}
	if plain, e := DecryptBytes(key, sealed); e != nil || !bytes.Equal(plain, photo) {
		t.Fatal("round trip failed", e)
	}
	if plain, e := DecryptBytes(key, photo); e != nil || !bytes.Equal(plain, photo) {
		t.Fatal("legacy plain photo no longer readable", e)
	}
	if _, e := DecryptBytes([]byte("other-key-other-key-other-key-00"), sealed); e == nil {
		t.Fatal("wrong key accepted")
	}
	sealed[len(sealed)-1] ^= 1
	if _, e := DecryptBytes(key, sealed); e == nil {
		t.Fatal("tampered photo accepted")
	}
}
