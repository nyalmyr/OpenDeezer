package deezer

import (
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestPrepareStreamRelinksOnlyRemovedIdenticalRecording(t *testing.T) {
	for _, tc := range []struct {
		name, original, alternative string
		wantReplacement             bool
	}{
		{"removed", `{"id":1,"isrc":"TEST123","readable":false}`, `{"id":2,"isrc":"TEST123","readable":true}`, true},
		{"different_recording", `{"id":1,"isrc":"TEST123","readable":false}`, `{"id":2,"isrc":"OTHER","readable":true}`, false},
		{"same_id", `{"id":1,"isrc":"TEST123","readable":false}`, `{"id":1,"isrc":"TEST123","readable":true}`, false},
		{"still_unavailable", `{"id":1,"isrc":"TEST123","readable":false}`, `{"id":2,"isrc":"TEST123","readable":false}`, false},
		{"account_restriction", `{"id":1,"isrc":"TEST123","readable":true}`, `{"id":2,"isrc":"TEST123","readable":true}`, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			c := New("dummy")
			loggedInPremium(c)
			c.licenseToken = "lic-1"
			c.userID = "1"
			c.restURLOverride = "http://rest.test"
			alternateCalls := 0
			publicCalls := 0
			c.http = &http.Client{Transport: rtFunc(func(r *http.Request) (*http.Response, error) {
				b := []byte{}
				if r.Body != nil {
					b, _ = io.ReadAll(r.Body)
				}
				switch {
				case strings.Contains(r.URL.RawQuery, "method=deezer.getUserData"):
					return loginResponseForTest(), nil
				case strings.Contains(r.URL.RawQuery, "method=song.getData"):
					token := "old"
					if strings.Contains(string(b), `"sng_id":"2"`) {
						token = "new"
						alternateCalls++
					}
					return jsonResponse([]byte(fmt.Sprintf(`{"error":{},"results":{"TRACK_TOKEN":%q,"GAIN":"0"}}`, token))), nil
				case r.URL.Host == "media.deezer.com":
					if strings.Contains(string(b), `"new"`) {
						return jsonResponse([]byte(`{"data":[{"media":[{"format":"MP3_128","sources":[{"url":"https://cdn.test/new"}]}]}]}`)), nil
					}
					return jsonResponse([]byte(`{"data":[{"errors":[{"code":4,"message":"no media"}]}]}`)), nil
				case r.URL.Path == "/track/1":
					publicCalls++
					return jsonResponse([]byte(tc.original)), nil
				case r.URL.Path == "/track/isrc:TEST123":
					publicCalls++
					return jsonResponse([]byte(tc.alternative)), nil
				default:
					return nil, fmt.Errorf("unexpected test route: %s", r.URL.Path)
				}
			})}
			plan, err := c.PrepareStream("1")
			if tc.wantReplacement {
				if err != nil || plan == nil || plan.TrackID != "2" || plan.Preview {
					t.Fatalf("replacement failed: plan=%v err=%v", plan, err)
				}
				if alternateCalls != 1 {
					t.Fatalf("relinked %d times", alternateCalls)
				}
			} else {
				if err == nil || plan != nil {
					t.Fatalf("unsafe replacement: plan=%v err=%v", plan, err)
				}
				if alternateCalls != 0 {
					t.Fatalf("attempted unsafe replacement")
				}
			}
			if publicCalls > 3 {
				t.Fatalf("unbounded resolution: %d", publicCalls)
			}
		})
	}
}
