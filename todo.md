# CAR Viewer - Project TODO

## Docker & Infrastructure
- [x] Create Dockerfile for Martin
- [x] Create docker-compose.yml for full stack
- [x] Configure Martin container for existing PostGIS
- [x] Setup networking between containers
- [x] Create Docker setup documentation
- [x] Create quick start guide

## Backend Setup
- [ ] Install Martin (Rust Vector Tile Server)
- [ ] Configure Martin to connect to PostGIS (localhost:5431)
- [ ] Create Martin configuration file (config.toml)
- [ ] Test Martin tile server with dw.dm_car table
- [ ] Verify MVT tiles generation from PostGIS

## Frontend - Map Component
- [x] Install Leaflet and Leaflet.VectorGrid dependencies
- [x] Create MapViewer component with Leaflet
- [x] Integrate Leaflet.VectorGrid for vector tiles
- [x] Configure Canvas renderer for performance
- [x] Connect to Martin tile server endpoint

## Styling & Interactivity
- [ ] Implement dynamic styling for geometries
- [ ] Add color coding for different property values
- [ ] Implement feature hover effects
- [ ] Add feature click/popup information
- [ ] Create legend for map layers

## UI Controls & Layout
- [ ] Implement full-screen map layout
- [ ] Add zoom controls (+ / -)
- [ ] Add pan controls
- [ ] Add layer toggle controls
- [ ] Implement loading indicator for tiles

## Performance Optimization
- [ ] Configure tile caching strategy
- [ ] Implement viewport-based tile loading
- [ ] Optimize geometry simplification for zoom levels
- [ ] Monitor and measure rendering performance
- [ ] Add performance metrics display (optional)

## Testing & Validation
- [ ] Test with actual dw.dm_car data (10GB)
- [ ] Verify performance with millions of geometries
- [ ] Test zoom/pan responsiveness
- [ ] Test on different browsers
- [ ] Load testing with concurrent requests

## Deployment
- [ ] Create deployment documentation
- [ ] Package Martin configuration
- [ ] Prepare frontend build
- [ ] Document setup instructions for user
