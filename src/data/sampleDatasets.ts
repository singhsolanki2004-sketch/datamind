export interface SampleDatasetSpec {
  id: string;
  title: string;
  fileName: string;
  domain: string;
  description: string;
  csv: string;
}

export const SAMPLE_DATASETS: SampleDatasetSpec[] = [
  {
    id: 'saas-churn',
    title: 'SaaS Customer Churn & Telemetry',
    fileName: 'saas_customer_churn.csv',
    domain: 'B2B Subscription Analytics',
    description: '48 account records across plan tiers, tenure, support load, NPS, payment health, and churn outcome.',
    csv: `customer_id,plan_tier,contract_type,tenure_months,monthly_spend_usd,weekly_active_days,support_tickets_30d,nps_score,payment_failures,signup_date,churned
CUST-1001,Growth,Annual,28,249.00,5,1,9,0,2024-06-14,No
CUST-1002,Starter,Monthly,3,49.00,1,4,3,2,2026-08-19,Yes
CUST-1003,Enterprise,Annual,42,1250.00,6,0,10,0,2023-05-02,No
CUST-1004,Starter,Monthly,5,49.00,2,3,4,1,2026-06-11,Yes
CUST-1005,Growth,Monthly,11,199.00,4,2,7,0,2025-12-03,No
CUST-1006,Growth,Monthly,4,199.00,1,6,2,2,2026-07-22,Yes
CUST-1007,Enterprise,Annual,36,1450.00,7,1,9,0,2023-11-18,No
CUST-1008,Starter,Monthly,2,49.00,1,5,,1,2026-09-14,Yes
CUST-1009,Growth,Annual,19,249.00,5,0,8,0,2025-04-08,No
CUST-1010,Enterprise,Annual,31,1100.00,6,2,8,0,2024-04-12,No
CUST-1011,Starter,Annual,16,39.00,4,1,7,0,2025-07-19,No
CUST-1012,Growth,Monthly,6,199.00,2,5,4,1,2026-05-25,Yes
CUST-1013,Starter,Monthly,1,49.00,1,3,3,0,2026-10-12,Yes
CUST-1014,Enterprise,Annual,50,1890.00,7,0,10,0,2022-09-20,No
CUST-1015,Growth,Annual,22,249.00,5,1,8,0,2025-01-15,No
CUST-1016,Growth,Monthly,7,199.00,3,4,,1,2026-04-03,Yes
CUST-1017,Starter,Monthly,9,49.00,4,1,6,0,2026-02-14,No
CUST-1018,Enterprise,Monthly,8,1250.00,3,5,5,1,2026-03-18,Yes
CUST-1019,Growth,Annual,25,249.00,6,0,9,0,2024-10-09,No
CUST-1020,Starter,Monthly,4,49.00,2,4,4,2,2026-07-07,Yes
CUST-1021,Enterprise,Annual,38,1350.00,6,1,9,0,2023-09-29,No
CUST-1022,Growth,Monthly,14,199.00,4,2,7,0,2025-09-12,No
CUST-1023,Starter,Annual,21,39.00,5,0,8,0,2025-02-22,No
CUST-1024,Growth,Monthly,3,199.00,1,7,2,3,2026-08-29,Yes
CUST-1025,Enterprise,Annual,45,1620.00,7,1,10,0,2023-02-11,No
CUST-1026,Starter,Monthly,6,49.00,2,3,5,1,2026-05-19,Yes
CUST-1027,Growth,Annual,18,249.00,5,1,,0,2025-05-06,No
CUST-1028,Growth,Monthly,10,199.00,4,1,7,0,2026-01-11,No
CUST-1029,Starter,Monthly,2,49.00,1,5,3,1,2026-09-21,Yes
CUST-1030,Enterprise,Annual,29,1200.00,6,1,8,0,2024-06-02,No
CUST-1031,Growth,Monthly,5,199.00,2,6,3,2,2026-06-28,Yes
CUST-1032,Starter,Annual,15,39.00,4,1,8,0,2025-08-04,No
CUST-1033,Enterprise,Annual,54,2400.00,7,0,10,0,2022-05-16,No
CUST-1034,Growth,Monthly,8,199.00,3,3,6,0,2026-03-01,No
CUST-1035,Starter,Monthly,3,49.00,1,4,4,1,2026-08-08,Yes
CUST-1036,Growth,Annual,27,249.00,5,0,9,0,2024-08-19,No
CUST-1037,Enterprise,Monthly,12,1250.00,4,4,6,1,2025-11-27,Yes
CUST-1038,Starter,Monthly,7,49.00,3,2,6,0,2026-04-17,No
CUST-1039,Growth,Monthly,4,199.00,2,5,,2,2026-07-15,Yes
CUST-1040,Enterprise,Annual,41,1480.00,6,1,9,0,2023-06-25,No
CUST-1041,Starter,Annual,19,39.00,4,1,7,0,2025-04-21,No
CUST-1042,Growth,Monthly,9,199.00,3,2,6,0,2026-02-02,No
CUST-1043,Starter,Monthly,1,49.00,1,6,2,2,2026-10-25,Yes
CUST-1044,Enterprise,Annual,34,1320.00,6,0,9,0,2024-01-19,No
CUST-1045,Growth,Monthly,6,199.00,2,4,5,1,2026-05-03,Yes
CUST-1046,Growth,Annual,23,249.00,5,1,8,0,2024-12-10,No
CUST-1047,Starter,Monthly,5,49.00,2,3,5,0,2026-06-04,No
CUST-1048,Enterprise,Annual,48,1750.00,7,0,10,0,2022-11-30,No`,
  },
  {
    id: 'retail-orders',
    title: 'Retail Orders & Revenue Ledger',
    fileName: 'ecommerce_orders_q4.csv',
    domain: 'E-Commerce Operations',
    description: '40 transaction records with unit pricing, discounts, shipping costs, net revenue, and return flags.',
    csv: `order_id,order_date,region,customer_segment,product_category,unit_price,quantity,discount_pct,shipping_cost,revenue_usd,returned
ORD-4001,2026-10-01,North America,Consumer,Electronics,320.00,1,0,12.50,320.00,No
ORD-4002,2026-10-02,Europe,Corporate,Office Furniture,540.00,2,10,45.00,972.00,No
ORD-4003,2026-10-03,North America,Home Office,Accessories,45.00,3,5,8.00,128.25,No
ORD-4004,2026-10-04,Asia Pacific,Consumer,Electronics,890.00,1,15,18.00,756.50,Yes
ORD-4005,2026-10-05,Europe,Consumer,Apparel,110.00,2,0,9.50,220.00,No
ORD-4006,2026-10-06,North America,Corporate,Electronics,420.00,4,12,24.00,1478.40,No
ORD-4007,2026-10-07,Latin America,Consumer,Apparel,85.00,1,20,14.00,68.00,Yes
ORD-4008,2026-10-08,North America,Home Office,Office Furniture,310.00,1,5,32.00,294.50,No
ORD-4009,2026-10-09,Asia Pacific,Corporate,Electronics,650.00,3,10,28.00,1755.00,No
ORD-4010,2026-10-10,Europe,Consumer,Accessories,38.00,4,0,7.50,152.00,No
ORD-4011,2026-10-11,North America,Consumer,Apparel,145.00,2,25,11.00,217.50,Yes
ORD-4012,2026-10-12,Europe,Home Office,Electronics,275.00,1,0,12.00,275.00,No
ORD-4013,2026-10-13,Asia Pacific,Consumer,Accessories,62.00,2,5,9.00,117.80,No
ORD-4014,2026-10-14,North America,Corporate,Office Furniture,780.00,2,8,55.00,1435.20,No
ORD-4015,2026-10-15,Latin America,Home Office,Electronics,490.00,1,15,22.00,416.50,Yes
ORD-4016,2026-10-16,Europe,Corporate,Accessories,52.00,6,10,10.00,280.80,No
ORD-4017,2026-10-17,North America,Consumer,Electronics,199.00,1,0,10.50,199.00,No
ORD-4018,2026-10-18,Asia Pacific,Home Office,Office Furniture,430.00,1,10,38.00,387.00,No
ORD-4019,2026-10-19,North America,Consumer,Apparel,95.00,3,20,12.00,228.00,Yes
ORD-4020,2026-10-20,Europe,Consumer,Electronics,560.00,1,5,16.00,532.00,No
ORD-4021,2026-10-21,North America,Corporate,Electronics,710.00,5,15,30.00,3017.50,No
ORD-4022,2026-10-22,Asia Pacific,Consumer,Apparel,72.00,2,0,11.00,144.00,No
ORD-4023,2026-10-23,Latin America,Corporate,Office Furniture,620.00,1,10,48.00,558.00,No
ORD-4024,2026-10-24,Europe,Home Office,Accessories,41.00,3,0,8.50,123.00,No
ORD-4025,2026-10-25,North America,Consumer,Office Furniture,285.00,1,20,34.00,228.00,Yes
ORD-4026,2026-10-26,Asia Pacific,Corporate,Electronics,940.00,2,5,25.00,1786.00,No
ORD-4027,2026-10-27,North America,Home Office,Accessories,58.00,2,0,7.00,116.00,No
ORD-4028,2026-10-28,Europe,Consumer,Apparel,130.00,1,15,9.50,110.50,No
ORD-4029,2026-10-29,North America,Corporate,Office Furniture,840.00,3,10,68.00,2268.00,No
ORD-4030,2026-10-30,Asia Pacific,Consumer,Electronics,380.00,1,25,15.00,285.00,Yes
ORD-4031,2026-10-31,Europe,Corporate,Electronics,510.00,2,5,19.00,969.00,No
ORD-4032,2026-11-01,North America,Consumer,Accessories,34.00,5,0,8.00,170.00,No
ORD-4033,2026-11-02,Latin America,Consumer,Apparel,98.00,2,10,14.00,176.40,No
ORD-4034,2026-11-03,North America,Home Office,Electronics,445.00,1,5,14.50,422.75,No
ORD-4035,2026-11-04,Asia Pacific,Corporate,Office Furniture,690.00,2,12,52.00,1214.40,No
ORD-4036,2026-11-05,Europe,Consumer,Office Furniture,260.00,1,20,30.00,208.00,Yes
ORD-4037,2026-11-06,North America,Corporate,Accessories,48.00,8,10,12.00,345.60,No
ORD-4038,2026-11-07,Asia Pacific,Home Office,Apparel,115.00,1,0,10.00,115.00,No
ORD-4039,2026-11-08,North America,Consumer,Electronics,615.00,1,5,16.00,584.25,No
ORD-4040,2026-11-09,Europe,Corporate,Office Furniture,920.00,2,8,60.00,1692.80,No`,
  },
  {
    id: 'hr-attrition',
    title: 'Employee Attrition & Workforce Survey',
    fileName: 'hr_attrition_survey.csv',
    domain: 'People Analytics & Retention',
    description: '40 employee profiles covering compensation, tenure, overtime load, satisfaction, and attrition risk.',
    csv: `employee_id,department,role_level,years_at_company,monthly_salary_usd,overtime_hours_mo,satisfaction_score,projects_completed,remote_pct,years_since_promotion,attrition
EMP-201,Engineering,Senior,6,11800,8,4.3,14,80,1,No
EMP-202,Sales,Associate,1,5200,26,2.1,6,20,1,Yes
EMP-203,Product,Lead,8,13400,6,4.6,18,60,2,No
EMP-204,Engineering,Mid,2,8600,24,2.4,9,40,2,Yes
EMP-205,Operations,Associate,3,4900,18,3.1,11,0,3,No
EMP-206,Sales,Mid,2,6700,28,1.9,7,20,2,Yes
EMP-207,Engineering,Principal,11,16200,4,4.8,22,80,1,No
EMP-208,Marketing,Mid,4,7100,10,3.8,12,60,1,No
EMP-209,Customer Success,Associate,1,4600,22,2.2,8,40,1,Yes
EMP-210,Engineering,Senior,5,11200,12,4.0,15,80,2,No
EMP-211,Operations,Mid,6,6300,20,2.7,13,0,4,Yes
EMP-212,Product,Senior,4,10900,9,4.2,13,60,1,No
EMP-213,Sales,Senior,7,9800,14,3.9,16,40,2,No
EMP-214,Engineering,Associate,1,6900,29,2.0,5,20,1,Yes
EMP-215,Marketing,Senior,5,8900,7,4.4,14,80,1,No
EMP-216,Customer Success,Mid,3,5800,19,2.8,10,40,3,Yes
EMP-217,Engineering,Lead,9,14100,5,4.7,19,80,1,No
EMP-218,Operations,Associate,2,4700,25,2.3,7,0,2,Yes
EMP-219,Product,Mid,3,9200,11,3.9,11,60,1,No
EMP-220,Sales,Associate,2,5400,21,2.6,8,20,2,Yes
EMP-221,Engineering,Senior,7,12400,8,4.5,17,80,2,No
EMP-222,Marketing,Associate,2,5600,15,3.4,9,60,2,No
EMP-223,Customer Success,Lead,6,8100,9,4.1,15,60,1,No
EMP-224,Engineering,Mid,4,9100,14,3.7,12,60,2,No
EMP-225,Operations,Senior,8,7800,11,3.8,16,20,3,No
EMP-226,Sales,Mid,3,6900,23,2.5,9,20,3,Yes
EMP-227,Product,Associate,1,7400,18,2.9,6,40,1,No
EMP-228,Engineering,Senior,5,11500,22,2.6,14,40,4,Yes
EMP-229,Marketing,Mid,3,7300,8,4.0,11,80,1,No
EMP-230,Customer Success,Associate,2,4800,24,2.1,7,20,2,Yes
EMP-231,Engineering,Lead,10,14800,6,4.6,21,80,2,No
EMP-232,Operations,Mid,4,6100,16,3.3,12,20,2,No
EMP-233,Sales,Senior,6,9500,12,4.0,15,40,1,No
EMP-234,Product,Senior,5,11100,10,4.3,14,60,1,No
EMP-235,Engineering,Mid,3,8800,27,2.2,8,40,3,Yes
EMP-236,Marketing,Lead,7,10400,7,4.5,17,80,2,No
EMP-237,Customer Success,Mid,4,6000,13,3.6,12,60,2,No
EMP-238,Operations,Lead,9,8900,9,4.2,18,40,2,No
EMP-239,Sales,Associate,1,5100,25,2.0,5,20,1,Yes
EMP-240,Engineering,Senior,6,12100,9,4.4,16,80,1,No`,
  },
];
