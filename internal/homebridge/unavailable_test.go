package homebridge

import (
	"fmt"
	internal "github.com/Cycl0o0/OpenDeezer/v3/internal/deezer"
	"strings"
	"testing"
)

func TestUnavailableRecordingIsNotProviderOutage(t *testing.T) {
	s, a, _ := fixture(t)
	if w := request(s, "GET", "/v1/account", tokenA); w.Code != 200 {
		t.Fatal(w.Code)
	}
	a.err = fmt.Errorf("private upstream detail: %w", internal.ErrNoFullMedia)
	w := request(s, "POST", "/v1/resolve/1", tokenA)
	if w.Code != 422 || !strings.Contains(w.Body.String(), "full_track_unavailable") || strings.Contains(w.Body.String(), "private") {
		t.Fatalf("wrong safe classification: %d %s", w.Code, w.Body.String())
	}
}
