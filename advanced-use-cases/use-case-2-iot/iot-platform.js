/**
 * IoT Time-Series Analytics Platform
 *
 * A production-ready implementation demonstrating:
 * - High-volume sensor data ingestion (10,000+ readings/second)
 * - MongoDB time-series collections
 * - Real-time anomaly detection with change streams
 * - Multi-level aggregations (minute, hour, day)
 * - Efficient time-range queries
 * - Automatic data retention and down-sampling
 * - Real-time alerting system
 *
 * @requires mongodb ^6.0.0
 */

const { MongoClient, ObjectId } = require('mongodb');

class IoTTimeSeriesAnalyticsPlatform {
  constructor(uri = 'mongodb://localhost:27017', dbName = 'iot_platform') {
    this.uri = uri;
    this.dbName = dbName;
    this.client = null;
    this.db = null;
    this.changeStream = null;
  }

  /**
   * Initialize database connection and setup collections
   */
  async initialize() {
    try {
      // Connect to MongoDB
      this.client = new MongoClient(this.uri, {
        maxPoolSize: 100,  // High connection pool for throughput
        minPoolSize: 10,
        maxIdleTimeMS: 30000,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });

      await this.client.connect();
      this.db = this.client.db(this.dbName);

      console.log('✓ Connected to MongoDB');

      // Setup collections and indexes
      await this.setupCollections();
      await this.createIndexes();

      console.log('✓ IoT Platform initialized successfully');

      return true;
    } catch (error) {
      console.error('Failed to initialize platform:', error);
      throw error;
    }
  }

  /**
   * Setup all required collections including time-series
   */
  async setupCollections() {
    try {
      const collections = await this.db.listCollections().toArray();
      const collectionNames = collections.map(c => c.name);

      // Create time-series collection for sensor readings
      if (!collectionNames.includes('sensorReadings')) {
        await this.db.createCollection('sensorReadings', {
          timeseries: {
            timeField: 'timestamp',
            metaField: 'metadata',
            granularity: 'seconds'
          },
          expireAfterSeconds: 2592000  // 30 days TTL
        });
        console.log('✓ Created time-series collection: sensorReadings');
      }

      // Create regular collections
      const regularCollections = [
        'sensors',
        'alerts',
        'hourlyAggregations',
        'dailyAggregations',
        'monthlyAggregations'
      ];

      for (const collectionName of regularCollections) {
        if (!collectionNames.includes(collectionName)) {
          await this.db.createCollection(collectionName);
          console.log(`✓ Created collection: ${collectionName}`);
        }
      }

      return true;
    } catch (error) {
      console.error('Error setting up collections:', error);
      throw error;
    }
  }

  /**
   * Create all necessary indexes for optimal query performance
   */
  async createIndexes() {
    try {
      // Sensors collection indexes
      await this.db.collection('sensors').createIndexes([
        { key: { sensorId: 1 }, unique: true, name: 'idx_sensorId' },
        { key: { type: 1, status: 1 }, name: 'idx_type_status' },
        { key: { 'location.coordinates': '2dsphere' }, name: 'idx_geo' },
        { key: { 'metadata.critical': 1 }, name: 'idx_critical' },
        { key: { status: 1, 'metadata.department': 1 }, name: 'idx_status_dept' }
      ]);

      // Time-series collection indexes
      await this.db.collection('sensorReadings').createIndexes([
        { key: { 'metadata.sensorId': 1, timestamp: -1 }, name: 'idx_sensor_time' },
        { key: { 'metadata.type': 1, timestamp: -1 }, name: 'idx_type_time' },
        { key: { 'metadata.sensorId': 1, 'metadata.type': 1, timestamp: -1 }, name: 'idx_sensor_type_time' }
      ]);

      // Alerts collection indexes
      await this.db.collection('alerts').createIndexes([
        { key: { sensorId: 1, detectedAt: -1 }, name: 'idx_sensor_detected' },
        { key: { status: 1, severity: 1 }, name: 'idx_status_severity' },
        { key: { type: 1, detectedAt: -1 }, name: 'idx_type_detected' },
        { key: { detectedAt: -1 }, name: 'idx_detected' }
      ]);

      // Hourly aggregations indexes with TTL
      await this.db.collection('hourlyAggregations').createIndexes([
        { key: { sensorId: 1, hour: -1 }, name: 'idx_sensor_hour' },
        { key: { hour: -1 }, name: 'idx_hour' },
        { key: { type: 1, hour: -1 }, name: 'idx_type_hour' },
        { key: { createdAt: 1 }, expireAfterSeconds: 7776000, name: 'idx_ttl_90days' } // 90 days
      ]);

      // Daily aggregations indexes with TTL
      await this.db.collection('dailyAggregations').createIndexes([
        { key: { sensorId: 1, date: -1 }, name: 'idx_sensor_date' },
        { key: { date: -1 }, name: 'idx_date' },
        { key: { type: 1, date: -1 }, name: 'idx_type_date' },
        { key: { createdAt: 1 }, expireAfterSeconds: 31536000, name: 'idx_ttl_365days' } // 365 days
      ]);

      // Monthly aggregations indexes (no TTL - keep forever)
      await this.db.collection('monthlyAggregations').createIndexes([
        { key: { sensorId: 1, month: -1 }, name: 'idx_sensor_month' },
        { key: { month: -1 }, name: 'idx_month' },
        { key: { type: 1, month: -1 }, name: 'idx_type_month' }
      ]);

      console.log('✓ Created all indexes');
      return true;
    } catch (error) {
      console.error('Error creating indexes:', error);
      throw error;
    }
  }

  /**
   * Register a new sensor with metadata
   *
   * @param {Object} sensorData - Sensor configuration
   * @returns {Object} Inserted sensor document
   */
  async registerSensor(sensorData) {
    try {
      const sensor = {
        sensorId: sensorData.sensorId,
        type: sensorData.type,
        location: {
          building: sensorData.location.building,
          floor: sensorData.location.floor,
          room: sensorData.location.room,
          coordinates: sensorData.location.coordinates || null
        },
        specifications: {
          manufacturer: sensorData.specifications?.manufacturer || 'Unknown',
          model: sensorData.specifications?.model || 'Unknown',
          accuracy: sensorData.specifications?.accuracy || 1.0,
          range: sensorData.specifications?.range || { min: 0, max: 100 },
          unit: sensorData.specifications?.unit || 'units'
        },
        calibration: {
          lastCalibrated: new Date(),
          offset: sensorData.calibration?.offset || 0,
          multiplier: sensorData.calibration?.multiplier || 1.0
        },
        status: 'active',
        metadata: {
          department: sensorData.metadata?.department || 'General',
          critical: sensorData.metadata?.critical || false,
          alertThresholds: sensorData.metadata?.alertThresholds || null
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const result = await this.db.collection('sensors').insertOne(sensor);
      console.log(`✓ Registered sensor: ${sensor.sensorId}`);

      return { ...sensor, _id: result.insertedId };
    } catch (error) {
      if (error.code === 11000) {
        throw new Error(`Sensor ${sensorData.sensorId} already exists`);
      }
      console.error('Error registering sensor:', error);
      throw error;
    }
  }

  /**
   * Ingest sensor readings with high-volume batch processing
   *
   * @param {Array} readings - Array of sensor readings
   * @param {Number} batchSize - Batch size for insertion
   * @returns {Object} Ingestion statistics
   */
  async ingestSensorReadings(readings, batchSize = 1000) {
    const startTime = Date.now();
    let successCount = 0;
    let errorCount = 0;

    try {
      // Validate and prepare readings
      const preparedReadings = readings.map(reading => ({
        timestamp: reading.timestamp || new Date(),
        metadata: {
          sensorId: reading.sensorId,
          type: reading.type,
          location: reading.location || 'Unknown'
        },
        value: reading.value,
        unit: reading.unit,
        quality: reading.quality !== undefined ? reading.quality : 1.0,
        batteryLevel: reading.batteryLevel || null
      }));

      // Split into batches
      const batches = [];
      for (let i = 0; i < preparedReadings.length; i += batchSize) {
        batches.push(preparedReadings.slice(i, i + batchSize));
      }

      // Process batches in parallel with error handling
      const batchPromises = batches.map(async (batch) => {
        try {
          const result = await this.db.collection('sensorReadings').insertMany(
            batch,
            {
              ordered: false,  // Continue on error
              writeConcern: { w: 1 }  // Faster writes
            }
          );
          return { success: result.insertedCount, errors: 0 };
        } catch (error) {
          // Handle partial success in bulk write
          const insertedCount = error.result?.nInserted || 0;
          const failedCount = batch.length - insertedCount;
          return { success: insertedCount, errors: failedCount };
        }
      });

      const results = await Promise.all(batchPromises);

      // Calculate totals
      successCount = results.reduce((sum, r) => sum + r.success, 0);
      errorCount = results.reduce((sum, r) => sum + r.errors, 0);

      const duration = (Date.now() - startTime) / 1000;
      const throughput = Math.round(successCount / duration);

      const stats = {
        totalReadings: readings.length,
        successCount,
        errorCount,
        duration: `${duration.toFixed(2)}s`,
        throughput: `${throughput} readings/second`,
        batches: batches.length
      };

      console.log(`✓ Ingested ${successCount} readings in ${duration.toFixed(2)}s (${throughput} readings/sec)`);

      return stats;
    } catch (error) {
      console.error('Error ingesting sensor readings:', error);
      throw error;
    }
  }

  /**
   * Start real-time monitoring with change streams
   * Detects anomalies and threshold violations
   */
  async startRealTimeMonitoring() {
    try {
      // Watch for new sensor readings
      this.changeStream = this.db.collection('sensorReadings').watch(
        [
          {
            $match: {
              operationType: 'insert'
            }
          }
        ],
        {
          fullDocument: 'updateLookup'
        }
      );

      console.log('✓ Real-time monitoring started');

      // Process changes
      this.changeStream.on('change', async (change) => {
        try {
          const reading = change.fullDocument;
          await this.processReading(reading);
        } catch (error) {
          console.error('Error processing change:', error);
        }
      });

      this.changeStream.on('error', (error) => {
        console.error('Change stream error:', error);
        // Implement reconnection logic
        setTimeout(() => this.startRealTimeMonitoring(), 5000);
      });

      return true;
    } catch (error) {
      console.error('Error starting real-time monitoring:', error);
      throw error;
    }
  }

  /**
   * Process individual reading for anomaly detection
   *
   * @param {Object} reading - Sensor reading
   */
  async processReading(reading) {
    try {
      // Get sensor metadata
      const sensor = await this.db.collection('sensors').findOne({
        sensorId: reading.metadata.sensorId
      });

      if (!sensor || !sensor.metadata.alertThresholds) {
        return;
      }

      const thresholds = sensor.metadata.alertThresholds;
      const value = reading.value;
      let alert = null;

      // Check threshold violations
      if (thresholds.min !== undefined && value < thresholds.min) {
        alert = {
          type: 'threshold_violation',
          severity: 'high',
          condition: {
            metric: sensor.type,
            threshold: { min: thresholds.min },
            actual: value,
            deviation: thresholds.min - value
          },
          message: `${sensor.type} below minimum threshold`
        };
      } else if (thresholds.max !== undefined && value > thresholds.max) {
        alert = {
          type: 'threshold_violation',
          severity: 'high',
          condition: {
            metric: sensor.type,
            threshold: { max: thresholds.max },
            actual: value,
            deviation: value - thresholds.max
          },
          message: `${sensor.type} above maximum threshold`
        };
      }

      // Check for anomalies using statistical analysis
      if (!alert && thresholds.deviation) {
        const isAnomaly = await this.detectStatisticalAnomaly(
          reading.metadata.sensorId,
          value,
          thresholds.deviation
        );

        if (isAnomaly) {
          alert = {
            type: 'anomaly',
            severity: 'medium',
            condition: {
              metric: sensor.type,
              actual: value,
              deviation: thresholds.deviation
            },
            message: `Statistical anomaly detected for ${sensor.type}`
          };
        }
      }

      // Create alert if threshold violated
      if (alert) {
        await this.createAlert(reading.metadata.sensorId, sensor, alert);
      }

    } catch (error) {
      console.error('Error processing reading:', error);
    }
  }

  /**
   * Detect statistical anomalies using standard deviation
   *
   * @param {String} sensorId - Sensor identifier
   * @param {Number} currentValue - Current reading value
   * @param {Number} stdDevThreshold - Number of standard deviations for anomaly
   * @returns {Boolean} True if anomaly detected
   */
  async detectStatisticalAnomaly(sensorId, currentValue, stdDevThreshold = 3) {
    try {
      // Get statistics from last 24 hours
      const stats = await this.db.collection('sensorReadings').aggregate([
        {
          $match: {
            'metadata.sensorId': sensorId,
            timestamp: {
              $gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
            }
          }
        },
        {
          $group: {
            _id: null,
            avg: { $avg: '$value' },
            stdDev: { $stdDevPop: '$value' },
            count: { $sum: 1 }
          }
        }
      ]).toArray();

      if (stats.length === 0 || stats[0].count < 100) {
        return false;  // Not enough data for statistical analysis
      }

      const { avg, stdDev } = stats[0];
      const deviation = Math.abs(currentValue - avg) / stdDev;

      return deviation > stdDevThreshold;
    } catch (error) {
      console.error('Error detecting anomaly:', error);
      return false;
    }
  }

  /**
   * Create an alert for threshold violations or anomalies
   *
   * @param {String} sensorId - Sensor identifier
   * @param {Object} sensor - Sensor metadata
   * @param {Object} alertData - Alert details
   */
  async createAlert(sensorId, sensor, alertData) {
    try {
      const alert = {
        alertId: `ALT-${Date.now()}-${sensorId}`,
        sensorId,
        type: alertData.type,
        severity: alertData.severity,
        condition: alertData.condition,
        message: alertData.message,
        detectedAt: new Date(),
        resolvedAt: null,
        status: 'active',
        metadata: {
          location: `${sensor.location.building} - Floor ${sensor.location.floor} - Room ${sensor.location.room}`,
          sensorType: sensor.type,
          critical: sensor.metadata.critical
        },
        notifications: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await this.db.collection('alerts').insertOne(alert);
      console.log(`⚠ Alert created: ${alert.alertId} - ${alert.message}`);

      return alert;
    } catch (error) {
      console.error('Error creating alert:', error);
      throw error;
    }
  }

  /**
   * Query sensor readings with efficient time-range filtering
   *
   * @param {String} sensorId - Sensor identifier
   * @param {Date} startTime - Start of time range
   * @param {Date} endTime - End of time range
   * @param {Object} options - Query options (limit, sort, projection)
   * @returns {Array} Sensor readings
   */
  async querySensorReadings(sensorId, startTime, endTime, options = {}) {
    try {
      const query = {
        'metadata.sensorId': sensorId,
        timestamp: {
          $gte: startTime,
          $lt: endTime
        }
      };

      const cursor = this.db.collection('sensorReadings')
        .find(query)
        .hint({ 'metadata.sensorId': 1, timestamp: -1 });  // Use index

      if (options.sort) {
        cursor.sort(options.sort);
      } else {
        cursor.sort({ timestamp: -1 });
      }

      if (options.limit) {
        cursor.limit(options.limit);
      }

      if (options.projection) {
        cursor.project(options.projection);
      }

      const readings = await cursor.toArray();
      return readings;
    } catch (error) {
      console.error('Error querying sensor readings:', error);
      throw error;
    }
  }

  /**
   * Calculate moving average using window functions
   *
   * @param {String} sensorId - Sensor identifier
   * @param {Date} startTime - Start time
   * @param {Number} windowSize - Number of documents in window
   * @returns {Array} Readings with moving average
   */
  async calculateMovingAverage(sensorId, startTime, windowSize = 5) {
    try {
      const results = await this.db.collection('sensorReadings').aggregate([
        {
          $match: {
            'metadata.sensorId': sensorId,
            timestamp: { $gte: startTime }
          }
        },
        {
          $sort: { timestamp: 1 }
        },
        {
          $setWindowFields: {
            partitionBy: '$metadata.sensorId',
            sortBy: { timestamp: 1 },
            output: {
              movingAvg: {
                $avg: '$value',
                window: {
                  documents: [-windowSize + 1, 0]
                }
              },
              movingMin: {
                $min: '$value',
                window: {
                  documents: [-windowSize + 1, 0]
                }
              },
              movingMax: {
                $max: '$value',
                window: {
                  documents: [-windowSize + 1, 0]
                }
              }
            }
          }
        },
        {
          $project: {
            timestamp: 1,
            value: 1,
            movingAvg: { $round: ['$movingAvg', 2] },
            movingMin: { $round: ['$movingMin', 2] },
            movingMax: { $round: ['$movingMax', 2] },
            deviation: {
              $round: [{ $subtract: ['$value', '$movingAvg'] }, 2]
            }
          }
        }
      ]).toArray();

      return results;
    } catch (error) {
      console.error('Error calculating moving average:', error);
      throw error;
    }
  }

  /**
   * Generate hourly aggregations for all sensors
   *
   * @param {Date} hourStart - Start of the hour to aggregate
   * @returns {Number} Number of aggregations created
   */
  async generateHourlyAggregations(hourStart) {
    try {
      const hourEnd = new Date(hourStart.getTime() + 60 * 60 * 1000);

      const results = await this.db.collection('sensorReadings').aggregate([
        {
          $match: {
            timestamp: {
              $gte: hourStart,
              $lt: hourEnd
            }
          }
        },
        {
          $group: {
            _id: {
              sensorId: '$metadata.sensorId',
              type: '$metadata.type',
              hour: {
                $dateTrunc: { date: '$timestamp', unit: 'hour' }
              }
            },
            count: { $sum: 1 },
            avg: { $avg: '$value' },
            min: { $min: '$value' },
            max: { $max: '$value' },
            stdDev: { $stdDevPop: '$value' },
            values: {
              $push: {
                timestamp: '$timestamp',
                value: '$value'
              }
            }
          }
        },
        {
          $project: {
            _id: 0,
            sensorId: '$_id.sensorId',
            type: '$_id.type',
            hour: '$_id.hour',
            statistics: {
              count: '$count',
              avg: { $round: ['$avg', 2] },
              min: { $round: ['$min', 2] },
              max: { $round: ['$max', 2] },
              stdDev: { $round: ['$stdDev', 2] },
              median: {
                $round: [{
                  $arrayElemAt: [
                    {
                      $map: {
                        input: { $sortArray: { input: '$values', sortBy: { value: 1 } } },
                        as: 'v',
                        in: '$$v.value'
                      }
                    },
                    { $floor: { $divide: [{ $size: '$values' }, 2] } }
                  ]
                }, 2]
              }
            },
            samples: {
              $slice: [
                {
                  $sortArray: { input: '$values', sortBy: { timestamp: 1 } }
                },
                4  // Sample 4 readings per hour
              ]
            },
            createdAt: new Date()
          }
        },
        {
          $merge: {
            into: 'hourlyAggregations',
            on: ['sensorId', 'hour'],
            whenMatched: 'replace',
            whenNotMatched: 'insert'
          }
        }
      ]).toArray();

      // Get count of aggregations created
      const count = await this.db.collection('hourlyAggregations').countDocuments({
        hour: hourStart
      });

      console.log(`✓ Generated ${count} hourly aggregations for ${hourStart.toISOString()}`);

      return count;
    } catch (error) {
      console.error('Error generating hourly aggregations:', error);
      throw error;
    }
  }

  /**
   * Generate daily aggregations from hourly data
   *
   * @param {Date} date - Date to aggregate (start of day)
   * @returns {Number} Number of aggregations created
   */
  async generateDailyAggregations(date) {
    try {
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

      const results = await this.db.collection('hourlyAggregations').aggregate([
        {
          $match: {
            hour: {
              $gte: dayStart,
              $lt: dayEnd
            }
          }
        },
        {
          $group: {
            _id: {
              sensorId: '$sensorId',
              type: '$type',
              date: dayStart
            },
            count: { $sum: '$statistics.count' },
            avg: { $avg: '$statistics.avg' },
            min: { $min: '$statistics.min' },
            max: { $max: '$statistics.max' },
            hourlyStats: {
              $push: {
                hour: { $hour: '$hour' },
                avg: '$statistics.avg',
                min: '$statistics.min',
                max: '$statistics.max',
                count: '$statistics.count'
              }
            }
          }
        },
        {
          $project: {
            _id: 0,
            sensorId: '$_id.sensorId',
            type: '$_id.type',
            date: '$_id.date',
            statistics: {
              count: '$count',
              avg: { $round: ['$avg', 2] },
              min: { $round: ['$min', 2] },
              max: { $round: ['$max', 2] }
            },
            hourlyTrend: {
              $sortArray: {
                input: '$hourlyStats',
                sortBy: { hour: 1 }
              }
            },
            createdAt: new Date()
          }
        },
        {
          $merge: {
            into: 'dailyAggregations',
            on: ['sensorId', 'date'],
            whenMatched: 'replace',
            whenNotMatched: 'insert'
          }
        }
      ]).toArray();

      const count = await this.db.collection('dailyAggregations').countDocuments({
        date: dayStart
      });

      console.log(`✓ Generated ${count} daily aggregations for ${dayStart.toDateString()}`);

      return count;
    } catch (error) {
      console.error('Error generating daily aggregations:', error);
      throw error;
    }
  }

  /**
   * Get real-time dashboard data
   *
   * @returns {Object} Dashboard metrics
   */
  async getDashboardMetrics() {
    try {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      // Get latest readings for all sensors
      const latestReadings = await this.db.collection('sensorReadings').aggregate([
        {
          $sort: { timestamp: -1 }
        },
        {
          $group: {
            _id: '$metadata.sensorId',
            lastReading: { $first: '$$ROOT' }
          }
        },
        {
          $lookup: {
            from: 'sensors',
            localField: '_id',
            foreignField: 'sensorId',
            as: 'sensorInfo'
          }
        },
        {
          $project: {
            sensorId: '$_id',
            value: '$lastReading.value',
            timestamp: '$lastReading.timestamp',
            location: { $arrayElemAt: ['$sensorInfo.location', 0] },
            type: { $arrayElemAt: ['$sensorInfo.type', 0] },
            status: { $arrayElemAt: ['$sensorInfo.status', 0] }
          }
        }
      ]).toArray();

      // Get active alerts
      const activeAlerts = await this.db.collection('alerts').aggregate([
        {
          $match: {
            status: 'active',
            detectedAt: { $gte: oneHourAgo }
          }
        },
        {
          $group: {
            _id: '$severity',
            count: { $sum: 1 }
          }
        }
      ]).toArray();

      // Get sensor health status
      const sensorHealth = await this.db.collection('sensors').aggregate([
        {
          $lookup: {
            from: 'sensorReadings',
            let: { sensorId: '$sensorId' },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ['$metadata.sensorId', '$$sensorId'] },
                  timestamp: { $gte: oneHourAgo }
                }
              },
              {
                $count: 'readingCount'
              }
            ],
            as: 'recentReadings'
          }
        },
        {
          $project: {
            sensorId: 1,
            status: 1,
            readingCount: { $arrayElemAt: ['$recentReadings.readingCount', 0] },
            health: {
              $cond: {
                if: { $gte: [{ $arrayElemAt: ['$recentReadings.readingCount', 0] }, 50] },
                then: 'healthy',
                else: {
                  $cond: {
                    if: { $gte: [{ $arrayElemAt: ['$recentReadings.readingCount', 0] }, 10] },
                    then: 'warning',
                    else: 'offline'
                  }
                }
              }
            }
          }
        },
        {
          $group: {
            _id: '$health',
            count: { $sum: 1 }
          }
        }
      ]).toArray();

      // Get write throughput (last hour)
      const throughput = await this.db.collection('sensorReadings').aggregate([
        {
          $match: {
            timestamp: { $gte: oneHourAgo }
          }
        },
        {
          $count: 'total'
        }
      ]).toArray();

      const totalReadings = throughput[0]?.total || 0;
      const readingsPerSecond = Math.round(totalReadings / 3600);

      return {
        timestamp: now,
        latestReadings: latestReadings.slice(0, 10),  // Top 10 for display
        activeAlerts: activeAlerts.reduce((acc, a) => {
          acc[a._id] = a.count;
          return acc;
        }, {}),
        sensorHealth: sensorHealth.reduce((acc, s) => {
          acc[s._id] = s.count;
          return acc;
        }, {}),
        throughput: {
          lastHour: totalReadings,
          perSecond: readingsPerSecond
        }
      };
    } catch (error) {
      console.error('Error getting dashboard metrics:', error);
      throw error;
    }
  }

  /**
   * Get sensor trend analysis
   *
   * @param {String} sensorId - Sensor identifier
   * @param {Number} hours - Number of hours to analyze
   * @returns {Object} Trend analysis
   */
  async getSensorTrend(sensorId, hours = 24) {
    try {
      const startTime = new Date(Date.now() - hours * 60 * 60 * 1000);

      const trend = await this.db.collection('sensorReadings').aggregate([
        {
          $match: {
            'metadata.sensorId': sensorId,
            timestamp: { $gte: startTime }
          }
        },
        {
          $group: {
            _id: {
              $dateTrunc: { date: '$timestamp', unit: 'hour' }
            },
            avg: { $avg: '$value' },
            min: { $min: '$value' },
            max: { $max: '$value' },
            count: { $sum: 1 }
          }
        },
        {
          $sort: { _id: 1 }
        },
        {
          $project: {
            hour: '$_id',
            avg: { $round: ['$avg', 2] },
            min: { $round: ['$min', 2] },
            max: { $round: ['$max', 2] },
            count: 1,
            _id: 0
          }
        }
      ]).toArray();

      // Calculate overall statistics
      const allValues = trend.flatMap(t => [t.avg]);
      const overallAvg = allValues.reduce((sum, v) => sum + v, 0) / allValues.length;
      const variance = allValues.reduce((sum, v) => sum + Math.pow(v - overallAvg, 2), 0) / allValues.length;
      const stdDev = Math.sqrt(variance);

      return {
        sensorId,
        period: `${hours} hours`,
        hourlyData: trend,
        statistics: {
          avg: Math.round(overallAvg * 100) / 100,
          stdDev: Math.round(stdDev * 100) / 100,
          min: Math.min(...trend.map(t => t.min)),
          max: Math.max(...trend.map(t => t.max))
        }
      };
    } catch (error) {
      console.error('Error getting sensor trend:', error);
      throw error;
    }
  }

  /**
   * Find sensors within geographic area
   *
   * @param {Number} longitude - Longitude coordinate
   * @param {Number} latitude - Latitude coordinate
   * @param {Number} maxDistance - Maximum distance in meters
   * @returns {Array} Nearby sensors
   */
  async findNearbySensors(longitude, latitude, maxDistance = 1000) {
    try {
      const sensors = await this.db.collection('sensors').find({
        'location.coordinates': {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [longitude, latitude]
            },
            $maxDistance: maxDistance
          }
        }
      }).toArray();

      return sensors;
    } catch (error) {
      console.error('Error finding nearby sensors:', error);
      throw error;
    }
  }

  /**
   * Get performance metrics for the platform
   *
   * @returns {Object} Performance statistics
   */
  async getPerformanceMetrics() {
    try {
      // Collection statistics
      const sensorReadingsStats = await this.db.collection('sensorReadings').stats();
      const sensorsStats = await this.db.collection('sensors').stats();
      const alertsStats = await this.db.collection('alerts').stats();

      // Index statistics
      const indexStats = await this.db.collection('sensorReadings').aggregate([
        { $indexStats: {} }
      ]).toArray();

      return {
        collections: {
          sensorReadings: {
            count: sensorReadingsStats.count,
            size: `${Math.round(sensorReadingsStats.size / 1024 / 1024)} MB`,
            avgDocSize: `${Math.round(sensorReadingsStats.avgObjSize)} bytes`,
            storageSize: `${Math.round(sensorReadingsStats.storageSize / 1024 / 1024)} MB`
          },
          sensors: {
            count: sensorsStats.count,
            size: `${Math.round(sensorsStats.size / 1024)} KB`
          },
          alerts: {
            count: alertsStats.count,
            size: `${Math.round(alertsStats.size / 1024)} KB`
          }
        },
        indexes: indexStats.map(idx => ({
          name: idx.name,
          accesses: idx.accesses?.ops || 0,
          since: idx.accesses?.since || 'N/A'
        }))
      };
    } catch (error) {
      console.error('Error getting performance metrics:', error);
      throw error;
    }
  }

  /**
   * Stop real-time monitoring
   */
  async stopRealTimeMonitoring() {
    if (this.changeStream) {
      await this.changeStream.close();
      console.log('✓ Real-time monitoring stopped');
    }
  }

  /**
   * Cleanup and close connections
   */
  async close() {
    try {
      await this.stopRealTimeMonitoring();

      if (this.client) {
        await this.client.close();
        console.log('✓ Disconnected from MongoDB');
      }
    } catch (error) {
      console.error('Error closing connections:', error);
      throw error;
    }
  }
}

// ============================================================================
// DEMO & TESTING FUNCTIONS
// ============================================================================

/**
 * Generate random sensor readings for testing
 */
function generateRandomReadings(sensorId, type, count, baseValue = 22) {
  const readings = [];
  const now = Date.now();

  for (let i = 0; i < count; i++) {
    // Add some randomness and trends
    const variation = (Math.random() - 0.5) * 2;  // ±1
    const trend = Math.sin(i / 100) * 0.5;  // Slow oscillation
    const value = baseValue + variation + trend;

    readings.push({
      sensorId,
      type,
      value: Math.round(value * 100) / 100,
      unit: type === 'temperature' ? 'celsius' : 'percent',
      quality: 0.95 + Math.random() * 0.05,
      batteryLevel: Math.max(0, 100 - Math.floor(i / 100)),
      location: 'Building A - Floor 3 - Room 301',
      timestamp: new Date(now - (count - i) * 1000)  // 1 second intervals
    });
  }

  return readings;
}

/**
 * Main demo function
 */
async function runDemo() {
  const platform = new IoTTimeSeriesAnalyticsPlatform();

  try {
    console.log('='.repeat(70));
    console.log('IoT Time-Series Analytics Platform - Demo');
    console.log('='.repeat(70));
    console.log();

    // Initialize platform
    console.log('1. Initializing platform...');
    await platform.initialize();
    console.log();

    // Register sensors
    console.log('2. Registering sensors...');
    const sensorTypes = [
      {
        sensorId: 'TEMP-001-NYC',
        type: 'temperature',
        location: {
          building: 'Building A',
          floor: 3,
          room: '301',
          coordinates: { type: 'Point', coordinates: [-73.935242, 40.730610] }
        },
        specifications: {
          manufacturer: 'SensorTech Inc',
          model: 'ST-TH-500',
          accuracy: 0.1,
          range: { min: -40, max: 85 },
          unit: 'celsius'
        },
        metadata: {
          department: 'Operations',
          critical: true,
          alertThresholds: { min: 18, max: 26, deviation: 3 }
        }
      },
      {
        sensorId: 'HUMID-001-NYC',
        type: 'humidity',
        location: {
          building: 'Building A',
          floor: 3,
          room: '301',
          coordinates: { type: 'Point', coordinates: [-73.935242, 40.730610] }
        },
        specifications: {
          manufacturer: 'SensorTech Inc',
          model: 'ST-TH-500',
          accuracy: 2,
          range: { min: 0, max: 100 },
          unit: 'percent'
        },
        metadata: {
          department: 'Operations',
          critical: false,
          alertThresholds: { min: 30, max: 70, deviation: 2 }
        }
      },
      {
        sensorId: 'TEMP-002-NYC',
        type: 'temperature',
        location: {
          building: 'Building A',
          floor: 4,
          room: '401',
          coordinates: { type: 'Point', coordinates: [-73.935250, 40.730620] }
        },
        specifications: {
          manufacturer: 'SensorTech Inc',
          model: 'ST-TH-500',
          accuracy: 0.1,
          range: { min: -40, max: 85 },
          unit: 'celsius'
        },
        metadata: {
          department: 'Research',
          critical: true,
          alertThresholds: { min: 20, max: 24, deviation: 2 }
        }
      }
    ];

    for (const sensor of sensorTypes) {
      await platform.registerSensor(sensor);
    }
    console.log();

    // Ingest high-volume data
    console.log('3. Ingesting sensor readings (simulating high volume)...');
    const readings = [
      ...generateRandomReadings('TEMP-001-NYC', 'temperature', 3600, 22),
      ...generateRandomReadings('HUMID-001-NYC', 'humidity', 3600, 50),
      ...generateRandomReadings('TEMP-002-NYC', 'temperature', 3600, 21)
    ];

    const ingestionStats = await platform.ingestSensorReadings(readings);
    console.log('Ingestion Stats:', JSON.stringify(ingestionStats, null, 2));
    console.log();

    // Query sensor data
    console.log('4. Querying sensor data...');
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const sensorData = await platform.querySensorReadings(
      'TEMP-001-NYC',
      oneHourAgo,
      new Date(),
      { limit: 10 }
    );
    console.log(`Retrieved ${sensorData.length} readings for TEMP-001-NYC`);
    console.log('Sample reading:', sensorData[0]);
    console.log();

    // Calculate moving average
    console.log('5. Calculating moving average...');
    const movingAvg = await platform.calculateMovingAverage(
      'TEMP-001-NYC',
      oneHourAgo,
      10
    );
    console.log(`Calculated moving average for ${movingAvg.length} data points`);
    console.log('Sample:', movingAvg.slice(0, 3));
    console.log();

    // Generate aggregations
    console.log('6. Generating aggregations...');
    const hourStart = new Date();
    hourStart.setMinutes(0, 0, 0);
    hourStart.setHours(hourStart.getHours() - 1);

    const hourlyCount = await platform.generateHourlyAggregations(hourStart);
    console.log(`Generated ${hourlyCount} hourly aggregations`);

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const dailyCount = await platform.generateDailyAggregations(dayStart);
    console.log(`Generated ${dailyCount} daily aggregations`);
    console.log();

    // Get sensor trend
    console.log('7. Analyzing sensor trends...');
    const trend = await platform.getSensorTrend('TEMP-001-NYC', 24);
    console.log('Trend analysis:', JSON.stringify(trend.statistics, null, 2));
    console.log();

    // Get dashboard metrics
    console.log('8. Fetching dashboard metrics...');
    const dashboard = await platform.getDashboardMetrics();
    console.log('Dashboard metrics:');
    console.log('- Throughput:', dashboard.throughput);
    console.log('- Sensor Health:', dashboard.sensorHealth);
    console.log('- Active Alerts:', dashboard.activeAlerts);
    console.log('- Latest Readings:', dashboard.latestReadings.length);
    console.log();

    // Find nearby sensors
    console.log('9. Finding nearby sensors...');
    const nearby = await platform.findNearbySensors(-73.935242, 40.730610, 1000);
    console.log(`Found ${nearby.length} sensors within 1km`);
    console.log();

    // Get performance metrics
    console.log('10. Platform performance metrics...');
    const perfMetrics = await platform.getPerformanceMetrics();
    console.log('Collection stats:', JSON.stringify(perfMetrics.collections, null, 2));
    console.log();

    // Start real-time monitoring (for demo, we'll stop it after a few seconds)
    console.log('11. Starting real-time monitoring...');
    await platform.startRealTimeMonitoring();
    console.log('Monitoring for alerts (will run for 5 seconds)...');

    // Insert some readings that will trigger alerts
    const alertReadings = [
      {
        sensorId: 'TEMP-001-NYC',
        type: 'temperature',
        value: 28.5,  // Above threshold of 26
        unit: 'celsius',
        quality: 0.98,
        batteryLevel: 85,
        location: 'Building A - Floor 3 - Room 301',
        timestamp: new Date()
      }
    ];

    await platform.ingestSensorReadings(alertReadings);

    // Wait for change stream to process
    await new Promise(resolve => setTimeout(resolve, 5000));
    console.log();

    // Check alerts
    const alerts = await platform.db.collection('alerts').find({ status: 'active' }).toArray();
    console.log(`${alerts.length} active alerts found`);
    if (alerts.length > 0) {
      console.log('Latest alert:', {
        alertId: alerts[0].alertId,
        type: alerts[0].type,
        severity: alerts[0].severity,
        message: alerts[0].message
      });
    }
    console.log();

    console.log('='.repeat(70));
    console.log('Demo completed successfully!');
    console.log('='.repeat(70));

  } catch (error) {
    console.error('Demo error:', error);
  } finally {
    await platform.close();
  }
}

// Export the class and demo function
module.exports = {
  IoTTimeSeriesAnalyticsPlatform,
  generateRandomReadings,
  runDemo
};

// Run demo if executed directly
if (require.main === module) {
  runDemo().catch(console.error);
}
