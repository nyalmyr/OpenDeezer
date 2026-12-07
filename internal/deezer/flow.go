package deezer

import (
	"encoding/json"
	"fmt"
)

// Flow returns Deezer's personalized "Flow" radio: an endless, taste-based
// track stream. Uses the gw radio.getUserRadio method (community convention);
// needs live validation against a real account.
//
// Flow (and FlowMore) may be called repeatedly; each invocation performs a
// fresh radio.getUserRadio call and returns a new batch. The engine side is
// intentionally a finite batch fetch — the frontend is responsible for
// re-calling when its local playback queue is running low (on queue-tail) to
// "refill". No signature change; FlowMore is provided as a readable alias for
// the refill use case.
func (c *Client) Flow() ([]Track, error) {
	if !c.LoggedIn() {
		return nil, fmt.Errorf("not logged in")
	}
	b, err := c.gw("radio.getUserRadio", fmt.Sprintf(`{"user_id":%s}`, jsonEsc(c.uid())))
	if err != nil {
		return nil, err
	}
	// results is usually {data:[...]}; some variants return a bare array.
	var obj struct {
		Results struct {
			Data []gwTrackDTO `json:"data"`
		} `json:"results"`
	}
	if err := json.Unmarshal(b, &obj); err == nil && len(obj.Results.Data) > 0 {
		return gwTracksToTracks(obj.Results.Data), nil
	}
	var arr struct {
		Results []gwTrackDTO `json:"results"`
	}
	if err := json.Unmarshal(b, &arr); err == nil && len(arr.Results) > 0 {
		return gwTracksToTracks(arr.Results), nil
	}
	return nil, nil
}

// ListeningHistory reads recent plays for the authenticated account across devices.
func (c *Client) ListeningHistory() ([]Track, error) {
	if !c.LoggedIn() {
		return nil, fmt.Errorf("not logged in")
	}
	body, err := c.gw("user.getSongsHistory", `{"start":0,"nb":100}`)
	if err != nil {
		return nil, err
	}
	var page struct {
		Results struct {
			Data []struct {
				gwTrackDTO
				Type string `json:"__TYPE__"`
			} `json:"data"`
		} `json:"results"`
	}
	if err := json.Unmarshal(body, &page); err != nil {
		return nil, err
	}
	if page.Results.Data == nil {
		return nil, fmt.Errorf("missing listening history")
	}
	tracks := make([]Track, 0, len(page.Results.Data))
	for _, entry := range page.Results.Data {
		if entry.Type == "song" && entry.SngID.String() != "" {
			tracks = append(tracks, entry.toTrack())
		}
	}
	return tracks, nil
}

// FlowMore is a semantic alias for Flow. It exists so calling code can
// express "get the next batch for flow refill" without changing behavior or
// Flow's signature. The frontend should invoke this (or Flow) when its queue
// drains toward the tail.
func (c *Client) FlowMore() ([]Track, error) { return c.Flow() }

// gwTracksToTracks maps gw DTOs to Tracks.
func gwTracksToTracks(in []gwTrackDTO) []Track {
	out := make([]Track, 0, len(in))
	for _, t := range in {
		out = append(out, t.toTrack())
	}
	return out
}
